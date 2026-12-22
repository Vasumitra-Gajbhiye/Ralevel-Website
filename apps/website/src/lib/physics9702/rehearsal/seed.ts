// Writes the rehearsal records. Only ever called with a rehearsal database
// (see target.ts), after `applyRehearsalEnv`. Running it again changes nothing.
//
// Site code is imported inside the functions, because it reads the database
// address the moment it loads.

import { createHash } from "node:crypto";
import { Types, type Model } from "mongoose";
import { ACCOUNTS, COURSE, histories, isSyntheticEmail } from "./accounts";
import { DECKS, FIXTURE_DATE, FIXTURE_VERSION, fixtureId, GLOSSARY, LIBRARY, PILOT_TOPIC, TOPICS } from "./content";
import { isRehearsalUri, type RehearsalTarget } from "./target";

type AnyModel = Model<any>;

/** Every model the pilot reads or writes, so their indexes exist before a page is opened. */
export async function models() {
  const of = (loaded: { default: unknown }) => loaded.default as AnyModel;
  return {
    Topic: of(await import("@/models/Topic")),
    Glossary: of(await import("@/models/Glossary")),
    Library: of(await import("@/models/resources2Data")),
    Deck: of(await import("@/models/flashcardDeck")),
    UserData: of(await import("@/models/userData")),
    StudySettings: of(await import("@/models/studySettings")),
    StudyActivity: of(await import("@/models/studyActivity")),
    PracticeAttempt: of(await import("@/models/practiceAttempt")),
    PracticeFollowUp: of(await import("@/models/practiceFollowUp")),
    PracticeSet: of(await import("@/models/practiceSet")),
    LessonState: of(await import("@/models/lessonState")),
    LessonReport: of(await import("@/models/lessonReport")),
    CourseItem: of(await import("@/models/courseItem")),
    CoursePilotStudy: of(await import("@/models/coursePilotStudy")),
    FlashcardProgress: of(await import("@/models/flashcardProgress")),
  };
}

/** Connects, and refuses to go on unless the connection really is the rehearsal database. */
export async function connectRehearsal(target: RehearsalTarget) {
  if (!isRehearsalUri(target.uri) || process.env.MONGODB_URI !== target.uri) {
    throw new Error("The rehearsal environment isn't set. Nothing was read or written.");
  }
  const { default: connectDB } = await import("@/lib/mongodb");
  const { default: mongoose } = await import("mongoose");
  await connectDB();
  const { name, host, port } = mongoose.connection;
  if (name !== target.db || host !== "127.0.0.1" || port !== 27028) {
    await mongoose.disconnect();
    throw new Error(`Connected to ${host}:${port}/${name}, not the rehearsal database. Nothing was read or written.`);
  }
  return mongoose;
}

/**
 * Mongoose gives every sub-record a random ID of its own. Each gets a fixed
 * one instead, named after where it sits, so two seeds are identical.
 */
function fixSubIds(value: unknown, where: string, top = true): void {
  if (!value || typeof value !== "object" || value instanceof Date) return;
  if (Array.isArray(value)) return value.forEach((item, i) => fixSubIds(item, `${where}:${i}`, false));
  const record = value as Record<string, unknown>;
  if (typeof (record as { toHexString?: unknown }).toHexString === "function") return;
  if (!top && record._id) record._id = new Types.ObjectId(fixtureId(where));
  for (const [field, inner] of Object.entries(record)) if (field !== "_id") fixSubIds(inner, `${where}:${field}`, false);
}

/** Checks a record against its schema, then puts it in place under a fixed ID. */
async function put(model: AnyModel, label: string, record: Record<string, unknown>) {
  const doc = new model({
    ...record,
    _id: fixtureId(label),
    ...(model.schema.get("timestamps") && { createdAt: FIXTURE_DATE, updatedAt: FIXTURE_DATE }),
  });
  await doc.validate();
  const plain = doc.toObject({ depopulate: true });
  fixSubIds(plain, label);
  try {
    await model.collection.replaceOne({ _id: doc._id }, plain, { upsert: true });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new Error(`${model.modelName} already has a different record where "${label}" belongs. Start again with --reset.`);
    }
    throw error;
  }
}

export type SeedReport = { version: number; database: string; reset: boolean; counts: Record<string, number>; digest: string };

export async function seedRehearsal(target: RehearsalTarget, { reset = false } = {}): Promise<SeedReport> {
  const mongoose = await connectRehearsal(target);
  if (reset) await mongoose.connection.dropDatabase();
  const m = await models();
  for (const model of Object.values(m)) await model.init();

  for (const topic of TOPICS) await put(m.Topic, `topic:${topic.topicId}`, { ...topic });
  for (const term of GLOSSARY) await put(m.Glossary, `glossary:${term.slug}`, term);
  for (const row of LIBRARY) await put(m.Library, `library:${row.slug}`, row);
  for (const deck of DECKS) await put(m.Deck, `deck:${deck.subject}/${deck.slug}`, deck);

  // The accounts go through the code that saves a signed-in student's work,
  // so their answers are marked and followed up exactly as a real one's are.
  const { practiceCourse } = await import("@/lib/course/practice/bank");
  const { checkRefs } = await import("@/lib/course/questions/placed");
  const { applyOps } = await import("@/lib/study/sync-server");
  const live = await practiceCourse(COURSE);
  const bank = live?.banks.find((b) => b.topicId === PILOT_TOPIC);
  const lesson = live?.lessons.find((l) => l.topicId === PILOT_TOPIC);
  if (!live || !bank || !lesson) throw new Error(`The pilot has no lesson and questions for ${PILOT_TOPIC}. Is the pilot switch on?`);
  const plans = histories(bank, checkRefs(bank), lesson.sections.map((s) => ({ id: s.id, revision: s.revision ?? 1 })));
  for (const account of ACCOUNTS) {
    await put(m.UserData, `account:${account.key}`, {
      name: account.name,
      email: account.email,
      roles: [],
      subjectsAS: ["Physics"],
      examSession: [],
      receiveEmails: false,
    });
    await put(m.StudySettings, `settings:${account.key}`, { userId: account.id, timeZone: account.timeZone });
    for (const sitting of plans[account.key]) await applyOps(account.id, sitting.ops, account.timeZone, sitting.now, sitting.now);
  }

  return { version: FIXTURE_VERSION, database: target.db, reset, ...(await fixtureState()) };
}

const SYNTHETIC_IDS = ACCOUNTS.map((a) => a.id);

/** Fields that differ between two identical seeds: IDs the database makes up, and when a row was last touched. */
const VOLATILE = new Set(["__v", "createdAt", "updatedAt"]);

function stable(value: unknown, dropId: boolean): unknown {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((v) => stable(v, false));
  if (typeof (value as { toHexString?: unknown }).toHexString === "function") return String(value);
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !VOLATILE.has(key) && !(dropId && key === "_id"))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => [key, stable(v, false)]),
  );
}

/**
 * What the fixture put in the database, as counts and one fingerprint. Two
 * seeds of the same code give the same fingerprint, on any clean database.
 */
export async function fixtureState(): Promise<{ counts: Record<string, number>; digest: string }> {
  const { default: mongoose } = await import("mongoose");
  const db = mongoose.connection.db!;
  const users = SYNTHETIC_IDS.map((id) => new mongoose.Types.ObjectId(id));
  const mine = { userId: { $in: users } };
  // [collection, filter, whether its _id is one the database made up]
  const parts: [string, object, boolean][] = [
    ["topics", { code: "9702" }, false],
    ["glossaries", { code: "9702" }, false],
    ["resources2datas", {}, false],
    ["flashcarddecks", {}, false],
    ["userdatas", { _id: { $in: users } }, false],
    ["studysettings", mine, false],
    ["practiceattempts", mine, true],
    ["practicefollowups", mine, true],
    ["lessonstates", mine, true],
    ["studyactivities", mine, true],
  ];
  const counts: Record<string, number> = {};
  const hash = createHash("sha256");
  for (const [name, filter, dropId] of parts) {
    const rows = (await db.collection(name).find(filter).toArray()).map((row) => JSON.stringify(stable(row, dropId))).sort();
    counts[name] = rows.length;
    hash.update(`${name}\n${rows.join("\n")}\n`);
  }
  return { counts, digest: hash.digest("hex").slice(0, 16) };
}

export { isSyntheticEmail };
