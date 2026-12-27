import "server-only";

// Applies changes from a signed-in student's devices to their account, and
// reads the account back. `userId` is always the UserData ID from the server
// session. For places, marks and bookmarks the latest change wins, whatever
// order they arrive in.

import { getPublishedTopics } from "@/lib/course/catalogue";
import { liveCourse } from "@/lib/course/content/live";
import { anchorPages } from "@/lib/course/lessons/pages";
import { practiceCourse, practiceEntry } from "@/lib/course/practice/bank";
import { recordAttempts, type StoredAttempt } from "@/lib/course/practice/record";
import type { PracticeSession, SessionItem } from "@/lib/course/practice/session";
import { isReading, type Reading } from "@/lib/course/reading";
import { COURSE_ENTRIES, findEntry } from "@/lib/course/registry";
import { isSaved, type SavedSection } from "@/lib/course/saved";
import { isSectionId, parseLessonUrl, topicForParsedUrl, type ParsedLessonUrl } from "@/lib/course/urls";
import { courseId } from "@/lib/course/view";
import connectDB from "@/lib/mongodb";
import LessonState from "@/models/lessonState";
import PracticeAttempt from "@/models/practiceAttempt";
import PracticeSet from "@/models/practiceSet";
import mongoose from "mongoose";
import { z } from "zod";
import { CHECK_PREFIX, MAX_OPS, MAX_SETS, type SetState, type Snapshot, type SyncOp } from "./sync-types";

/* ------------------------------- What arrives ------------------------------ */

const section = z.string().max(64).refine(isSectionId);
const course = z.string().min(1).max(100);
const topicId = z.string().regex(/^\d+(\.\d+)+$/).max(16);
const time = z.number().finite().min(0);
const revision = z.number().int().min(1).max(100000);
const order = z.array(z.string().max(4)).max(6);
const flag = z.boolean().optional();

export const attemptFields = {
  submission: z.string().uuid(),
  set: z.string().min(1).max(160),
  id: section,
  revision,
  order: order.optional(),
  answer: z
    .object({ choice: z.string().max(4).optional(), text: z.string().max(80).optional(), unit: z.string().max(12).optional() })
    .strict(),
  hint: z.boolean(),
  extra: flag,
  at: time,
};

const item = z
  .object({
    ref: z.object({ id: section, revision, order: order.optional() }).strict(),
    section,
    skill: section,
    seen: z.enum(["new", "repeat"]),
    review: z.literal(true).optional(),
    retryOf: section.optional(),
    hint: flag,
    flagged: flag,
    skipped: flag,
    withdrawn: flag,
  })
  .strict();

const set = z
  .object({
    id: z.string().uuid(),
    course,
    topics: z.array(topicId).max(40),
    section: section.optional(),
    explicitEdition: flag,
    items: z.array(item).min(1).max(60),
    index: z.number().int().min(0).max(60),
    startedAt: time,
    updatedAt: time,
  })
  .strict()
  .refine((s) => s.index <= s.items.length);

const op: z.ZodType<SyncOp> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("attempt"), course, ...attemptFields }).strict(),
  z.object({ type: z.literal("set"), set }).strict(),
  z.object({ type: z.literal("read"), course, topicId, read: z.boolean(), at: time }).strict(),
  z.object({ type: z.literal("page"), course, topicId, page: section, done: z.boolean(), at: time }).strict(),
  z.object({ type: z.literal("place"), course, reading: z.custom<Reading>(isReading).nullable(), at: time }).strict(),
  z.object({ type: z.literal("save"), item: z.custom<SavedSection>(isSaved), saved: z.boolean(), at: time }).strict(),
]);

export const syncSchema = z
  .object({
    account: z.string().min(1).max(100),
    ops: z.array(op).max(MAX_OPS),
    pull: z.boolean(),
    timeZone: z.string().max(64).optional(),
  })
  .strict();

/* --------------------------------- Saving --------------------------------- */

/** Answers given on a device keep their time, within reason. */
const OLDEST = 30 * 24 * 60 * 60 * 1000;

/** A course as pages name it, "cambridge/physics/9702", with the years its links mean by default. */
const withYears = (id: string) => COURSE_ENTRIES.find((e) => e.isDefault && courseId(e.edition) === id)?.edition.key ?? id;
const withoutYears = (key: string) => key.split("/").slice(0, 3).join("/");

async function knownTopic(key: string, topic: string) {
  const entry = findEntry(key);
  if (entry) return entry.edition.chapters.some((chapter) => chapter.topics.some((t) => t.id === topic));
  return (await getPublishedTopics()).some((t) => courseId(t) === withoutYears(key) && t.topicId === topic);
}

/** The topic a lesson's address opens, or undefined when it opens nothing. */
async function topicAt(key: string, parsed: ParsedLessonUrl) {
  const entry = findEntry(key);
  if (entry) return topicForParsedUrl(entry, parsed) ?? undefined;
  // Only a lesson written for its course has pages.
  if (parsed.page) return undefined;
  return (await getPublishedTopics()).find(
    (t) =>
      courseId(t) === courseId(parsed) && t.level === parsed.level && t.chapterSlug === parsed.chapterSlug && t.slug === parsed.slug,
  )?.topicId;
}

/** Whether a lesson has this page now. */
async function knownPage(key: string, topic: string, page: string) {
  const entry = findEntry(key);
  const lesson = entry && (await liveCourse(entry)).lessons.find((l) => l.topicId === topic);
  return !!lesson && Object.values(anchorPages(lesson)).includes(page);
}

/** Stands for a course in place of a topic, to remember when its place was cleared. */
const WHOLE_COURSE = "*";

/** Applies a change unless a newer one is already there. */
async function setIfNewer(filter: object, stamp: string, at: number, fields: object) {
  try {
    await LessonState.updateOne(
      { ...filter, $or: [{ [stamp]: { $exists: false } }, { [stamp]: { $lt: at } }] },
      { $set: { ...fields, [stamp]: at } },
      { upsert: true },
    );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
  }
}

/** Saves changes. Ones about things the site doesn't have are ignored. */
export async function applyOps(userId: string, ops: readonly SyncOp[], timeZone: string, now: Date, real = new Date()) {
  await connectDB();
  // A device with a wrong clock can't win over every later change.
  const stamp = (at: number) => Math.min(at, real.getTime());

  const attempts = ops.filter((op) => op.type === "attempt");
  for (const [key, own] of Map.groupBy(attempts, (a) => a.course)) {
    const entry = await practiceCourse(key);
    if (!entry) continue;
    const inputs = own.map((a) => ({ ...a, at: Math.min(now.getTime(), Math.max(now.getTime() - OLDEST, a.at)) }));
    await recordAttempts(userId, entry, inputs, timeZone);
  }

  for (const op of ops) {
    if (op.type === "set") {
      if (!practiceEntry(op.set.course)) continue;
      const updatedAt = new Date(stamp(op.set.updatedAt));
      try {
        await PracticeSet.updateOne(
          { userId, id: op.set.id, updatedAt: { $lte: updatedAt } },
          { $set: { course: op.set.course, state: { ...op.set, updatedAt: updatedAt.getTime() }, updatedAt } },
          { upsert: true },
        );
      } catch (error) {
        // The account has a newer place in this set.
        if ((error as { code?: number }).code !== 11000) throw error;
      }
    } else if (op.type === "read") {
      const key = withYears(op.course);
      if (!(await knownTopic(key, op.topicId))) continue;
      await setIfNewer({ userId, course: key, topicId: op.topicId }, "readAt", stamp(op.at), { read: op.read });
    } else if (op.type === "page") {
      const key = withYears(op.course);
      if (!(await knownPage(key, op.topicId, op.page))) continue;
      const path = `pages.${op.page}`;
      await setIfNewer({ userId, course: key, topicId: op.topicId }, `${path}.changedAt`, stamp(op.at), { [`${path}.done`]: op.done });
    } else if (op.type === "place") {
      const at = stamp(op.at);
      if (!op.reading) {
        const mine = { userId, course: { $in: courseKeys(op.course) }, placeAt: { $lt: at } };
        await LessonState.updateMany(mine, { $unset: { place: 1 }, $set: { placeAt: at } });
        // For an older place that is still on its way from another device.
        await setIfNewer({ userId, course: withYears(op.course), topicId: WHOLE_COURSE }, "placeAt", at, {});
        continue;
      }
      const parsed = parseLessonUrl(op.reading.path);
      if (!parsed || "error" in parsed || courseId(parsed) !== op.course) continue;
      const key = parsed.syllabus ? `${op.course}/${parsed.syllabus}` : withYears(op.course);
      if ((await topicAt(key, parsed)) !== op.reading.topicId) continue;
      const cleared = { userId, course: withYears(op.course), topicId: WHOLE_COURSE, placeAt: { $gte: at } };
      if (await LessonState.exists(cleared)) continue;
      const { path, title, section } = op.reading;
      const place = { path, title: title.slice(0, 200), ...(section && { section: section.slice(0, 200) }), at };
      await setIfNewer({ userId, course: key, topicId: op.reading.topicId }, "placeAt", at, { place });
    } else if (op.type === "save") {
      const { item } = op;
      const at = stamp(op.at);
      const entry = findEntry(item.course);
      const live = entry && (await liveCourse(entry));
      const plan = live?.associations.lessons.find((l) => l.topicId === item.topicId);
      if (!plan) continue;
      if (!plan.sections.some((s) => s.id === item.section) && !(await knownPage(item.course, item.topicId, item.section))) continue;
      const { revision, title, lesson } = item;
      const path = `saved.${item.section}`;
      await setIfNewer({ userId, course: item.course, topicId: item.topicId }, `${path}.changedAt`, at, {
        [`${path}.saved`]: op.saved,
        [`${path}.revision`]: revision,
        [`${path}.title`]: title,
        [`${path}.lesson`]: lesson,
        [`${path}.at`]: Math.min(item.at, at),
      });
    }
  }
}

const courseKeys = (id: string) => [id, ...COURSE_ENTRIES.filter((e) => courseId(e.edition) === id).map((e) => e.edition.key)];

/* --------------------------------- Reading -------------------------------- */

type LessonRow = {
  course: string;
  topicId: string;
  place?: { path: string; title: string; section?: string; at: number };
  read?: boolean;
  readAt?: number;
  pages?: Record<string, { done: boolean; changedAt: number }>;
  saved?: Record<string, { saved: boolean; revision: number; title: string; lesson: string; at: number }>;
};

const toAttempt = (a: StoredAttempt): NonNullable<SessionItem["attempt"]> => ({
  submission: a.submission,
  answer: a.answer,
  correct: a.correct,
  hint: a.hint,
  ...(a.misconception && { misconception: a.misconception }),
  at: a.at,
});

export async function readSnapshot(userId: string): Promise<Snapshot> {
  await connectDB();
  const [setRows, checkRows, seenRows, lessons] = await Promise.all([
    PracticeSet.find({ userId }, { _id: 0, state: 1 }).sort({ updatedAt: -1 }).limit(MAX_SETS).lean<{ state: SetState }[]>(),
    findAttempts({ userId, set: { $gte: CHECK_PREFIX, $lt: CHECK_PREFIX + "\uffff" } }),
    PracticeAttempt.aggregate<{ _id: string; at: Date }>([
      { $match: { userId: new mongoose.Types.ObjectId(userId) } },
      { $group: { _id: "$question", at: { $max: "$at" } } },
    ]),
    LessonState.find({ userId }, { _id: 0, userId: 0 }).lean<LessonRow[]>(),
  ]);
  const states = setRows.map((row) => row.state);
  const answers = await findAttempts({ userId, set: { $in: states.map((s) => s.id) } });

  const marks: Snapshot["marks"] = {};
  const pages: Snapshot["pages"] = {};
  const readings: Snapshot["readings"] = {};
  const saved: SavedSection[] = [];
  for (const row of lessons) {
    const id = withoutYears(row.course);
    if (row.read && row.readAt) (marks[id] ??= {})[row.topicId] = row.readAt;
    const ticked = Object.entries(row.pages ?? {}).filter(([, page]) => page.done);
    if (ticked.length) (pages[id] ??= {})[row.topicId] = Object.fromEntries(ticked.map(([page, { changedAt }]) => [page, changedAt]));
    if (row.place && row.place.at > (readings[id]?.at ?? 0)) readings[id] = { ...row.place, topicId: row.topicId };
    for (const [section, s] of Object.entries(row.saved ?? {})) {
      const { saved: on, revision, title, lesson, at } = s;
      if (on) saved.push({ course: row.course, topicId: row.topicId, section, revision, title, lesson, at });
    }
  }

  return {
    sets: states.map((state) => ({
      ...state,
      items: state.items.map((i) => {
        const found = answers.find((a) => a.set === state.id && a.question === i.ref.id && a.revision === i.ref.revision);
        return found ? { ...i, skipped: undefined, attempt: toAttempt(found) } : i;
      }),
    })),
    checks: Object.fromEntries(
      [...Map.groupBy(checkRows, (a) => a.set)].map(([set, rows]) => [set.slice(CHECK_PREFIX.length), toCheck(rows)]),
    ),
    seen: Object.fromEntries(seenRows.map((row) => [row._id, row.at.getTime()])),
    marks,
    pages,
    readings,
    saved: saved.sort((a, b) => b.at - a.at),
  };
}

type AttemptRow = StoredAttempt & { course: string };

async function findAttempts(filter: object): Promise<AttemptRow[]> {
  const rows = await PracticeAttempt.find(filter, { _id: 0, userId: 0, point: 0, marks: 0 })
    .sort({ at: 1 })
    .lean<(Omit<AttemptRow, "at"> & { at: Date })[]>();
  return rows.map((row) => ({ ...row, at: row.at.getTime() }));
}

/** A lesson's own question and any extra ones tried after it, showing the first. */
function toCheck(all: AttemptRow[]): PracticeSession {
  // Once a question has been answered in a newer form, that answer takes its place.
  const newest = new Map<string, AttemptRow>();
  for (const row of all) if (row.revision >= (newest.get(row.question)?.revision ?? 0)) newest.set(row.question, row);
  const rows = [...newest.values()];
  const [first] = rows;
  return {
    id: "check",
    course: first.course,
    topics: [first.topicId],
    section: first.section,
    items: rows.map((a, i) => ({
      ref: { id: a.question, revision: a.revision, ...(a.order && { order: a.order }) },
      section: a.section,
      skill: a.skill,
      seen: a.kind === "repeat" ? "repeat" : "new",
      ...(i > 0 && { retryOf: first.question }),
      attempt: toAttempt(a),
    })),
    index: 0,
    startedAt: first.at,
    updatedAt: Math.max(...rows.map((row) => row.at)),
  };
}
