import { courseSettings } from "@/lib/course/settings";
import "server-only";

// What staff pages and routes do with items. Access: `courses` can write and
// hide, `course-review` can also decide what students get.

import { canAccessSection } from "@/lib/admin-access/server";
import type { AdminSectionKey } from "@/lib/admin-access/sections";
import { authorizeAdminApi } from "@/lib/adminApiAuth";
import { enforceSameOrigin } from "@/lib/csrf";
import { subjectPath } from "@/lib/curriculum-routes";
import { getGlossaryTerms } from "@/lib/data/curriculum";
import type { AuthSession } from "@/types/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { CourseKey } from "../ids";
import { pilotEntry } from "../pilot";
import { checkRefs } from "../questions/placed";
import { checkPlan } from "./plan-checks";
import type { TopicPlan } from "./plan";
import { findEntry, type CourseEntry } from "../registry";
import { routeFor } from "../urls";
import { checkQuestion, checkSection, problems, type CheckContext } from "./checks";
import { fieldName, type Finding } from "./findings";
import { ContentError } from "./errors";
import { bodySchema, shapeProblems } from "./schema";
import { quickRef } from "./coverage";
import { approvedPlan, plannedCourse, changeItem, getItem, listItems, type ItemRef } from "./store";
import { ITEM_KINDS, latestRevision, liveRevision, NOTE_KINDS, REASONS, revisionOf, shownRevision, type Body, type Item, type QuestionBody, type Reason, type SectionBody } from "./types";
import { addNote, approve, discardDraft, hideItem, requestChanges, restore, saveDraft, showItem, submit, type Actor } from "./workflow";

/** The edition staff may work on, or null while its pilot is off. */
export function staffCourse(key: string): CourseEntry | null {
  const entry = findEntry(key);
  return entry && pilotEntry(entry.edition) ? entry : null;
}

export async function staffActor(session: AuthSession): Promise<Actor> {
  return {
    userId: session.userData.id,
    name: session.user.name || session.user.email,
    canReview: await canAccessSection(session.userData.roles, "course-review"),
    origin: "person",
  };
}

/* --------------------------------- Checks --------------------------------- */

/** Glossary words by slug, or undefined when they couldn't be read. */
export async function courseGlossary(entry: CourseEntry, topicId: string) {
  const route = routeFor(entry, topicId);
  if (!route) return undefined;
  const { board, subject, code } = entry.edition;
  try {
    const terms = await getGlossaryTerms(board, route.level, subject, code);
    return {
      href: `${subjectPath(board, route.level, subject, code)}/glossary`,
      terms: Object.fromEntries(terms.map(({ slug, term, definition }) => [slug, { term, definition }])),
    };
  } catch {
    return undefined;
  }
}

export async function glossarySlugs(entry: CourseEntry, topicId: string) {
  const glossary = await courseGlossary(entry, topicId);
  return glossary && Object.keys(glossary.terms);
}

const bodyOf = (item: Item) => revisionOf(item, shownRevision(item) ?? latestRevision(item))?.body;

/** What the automatic checks compare one item with. */
export function checkContext(entry: CourseEntry, items: readonly Item[], topicId: string, ref: string, glossary?: readonly string[]): CheckContext {
  const { banks } = plannedCourse(entry, items);
  const bank = banks.find((b) => b.topicId === topicId);
  const own = items.filter((item) => item.topicId === topicId);
  const planItem = own.find((item) => item.kind === "plan");
  const previous = planItem && shownRevision(planItem);
  const others = banks.filter((b) => b.topicId !== topicId);
  const questions = own.flatMap((item) => {
    const body = item.kind === "question" && item.ref !== ref && bodyOf(item);
    return body ? [{ ref: item.ref, body: body as QuestionBody }] : [];
  });
  return {
    figures: items.filter((i): i is Item<"figure"> => i.kind === "figure"),
    topic: courseSettings.asTopics(entry.edition).find((t) => t.id === topicId),
    plan: approvedPlan(planItem),
    previousPlan: planItem && previous ? revisionOf(planItem, previous)?.body as TopicPlan : undefined,
    otherSkills: others.flatMap((b) => b.skills.map((s) => s.id)),
    otherQuestions: new Set([
      ...others.flatMap((b) => [...checkRefs(b), ...Object.values(b.reserves)]),
      ...items.filter((i) => i.kind === "question" && i.topicId !== topicId).map((i) => i.ref),
    ]),
    points: courseSettings.topics(entry.edition).find((t) => t.id === topicId)?.points.map((p) => p.id) ?? [],
    skills: bank?.skills ?? [],
    misconceptions: bank?.misconceptions ?? [],
    sections: own
      .filter((item) => item.kind === "section")
      .map((item) => ({ id: item.ref, blocks: ((bodyOf(item) as SectionBody | undefined)?.blocks ?? []).flatMap((b) => b.id ?? []) })),
    prompts: questions.map(({ ref, body }) => ({ ref, prompt: body.prompt })),
    linked: questions.map(({ ref, body }) => ({ section: body.explain.section, block: body.explain.block, question: ref })),
    ...(glossary && { glossary }),
  };
}

export function checkBody(kind: Item["kind"], ref: string, body: Body, context: CheckContext): Finding[] {
  if (kind === "figure") return [];
  if (kind === "plan") {
    if (!context.topic || context.topic.id !== ref) return [{ level: "problem", message: "Choose an AS topic." }];
    const plan = body as TopicPlan;
    const findings = checkPlan(plan, context.topic, context.previousPlan ?? context.plan);
    for (const question of [...checkRefs(plan), ...Object.values(plan.reserves)]) {
      if (context.otherQuestions?.has(question)) findings.push({ level: "problem", field: "checks", message: `Another topic already uses question ${question}.` });
    }
    for (const skill of plan.skills) {
      if (context.otherSkills?.includes(skill.id)) findings.push({ level: "problem", field: "skills", message: `Another topic already uses skill ${skill.id}.` });
    }
    return findings;
  }
  return kind === "section" ? checkSection(ref, body as SectionBody, context) : checkQuestion(ref, body as QuestionBody, context);
}

/** Reads a body someone sent and stops anything that mustn't reach a reviewer. */
export async function readyBody(entry: CourseEntry, target: ItemRef, raw: unknown): Promise<{ body: Body; findings: Finding[] }> {
  const parsed = bodySchema(target.kind).safeParse(raw);
  if (!parsed.success) {
    throw new ContentError(422, "Fix these before sending it for review.", "problems", shapeProblems(parsed.error).slice(0, 12));
  }
  const [items, glossary] = await Promise.all([listItems(target.course), glossarySlugs(entry, target.topicId)]);
  const findings = checkBody(target.kind, target.ref, parsed.data, checkContext(entry, items, target.topicId, target.ref, glossary));
  const stop = problems(findings);
  if (stop.length) {
    throw new ContentError(422, "Fix these before sending it for review.", "problems", stop.map(fieldName));
  }
  return { body: parsed.data, findings };
}

/** Checks a version again before students get it, because what it links to may have changed since it was sent. */
async function stillPasses(entry: CourseEntry, target: ItemRef, revision: number) {
  const [items, glossary] = await Promise.all([listItems(target.course), glossarySlugs(entry, target.topicId)]);
  const item = items.find((i) => i.kind === target.kind && i.topicId === target.topicId && i.ref === target.ref);
  const body = item && revisionOf(item, revision)?.body;
  // A version that isn't there gets a better message from the change itself.
  if (!body) return;
  const stop = problems(checkBody(target.kind, target.ref, body, { ...checkContext(entry, items, target.topicId, target.ref, glossary), publishing: true }));
  if (stop.length) throw new ContentError(422, "Students can’t get this version until these are fixed.", "problems", stop.map(fieldName));
}

/* --------------------------------- Actions -------------------------------- */

const target = {
  course: z.string().min(1).max(100),
  kind: z.enum(ITEM_KINDS),
  topicId: z.string().regex(/^\d+(\.\d+)+$/).max(16),
  ref: z.string().regex(/^(?:[a-z][a-z0-9-]{0,47}|\d+(?:\.\d+)+)$/).max(48),
  version: z.number().int().min(0),
};
const revision = z.number().int().min(1);
const words = (max: number) => z.string().trim().max(max);
const said = (message: string) => words(1000).min(1, message);
/** An hour at most, so a page left open doesn't count as work. */
const seconds = z.number().int().min(0).transform((n) => Math.min(n, 3600)).optional();
/** A draft may be unfinished, so only its size is limited. */
const loose = z.record(z.string(), z.unknown()).refine((body) => JSON.stringify(body).length < 200_000, "That’s too long");
const reasons = z.array(z.enum(Object.keys(REASONS) as [Reason, ...Reason[]])).min(1, "Choose at least one reason").max(8);

export const actionSchema = z.discriminatedUnion("action", [
  z.object({ ...target, kind: z.literal("figure"), action: z.literal("submit_figure") }).strict(),
  z.object({ ...target, action: z.literal("save"), body: loose, note: words(500).default(""), source: words(300).default("") }).strict(),
  z.object({ ...target, action: z.literal("discard") }).strict(),
  z.object({ ...target, action: z.literal("submit"), body: loose, note: said("Say what you changed"), source: words(300).default("") }).strict(),
  z.object({ ...target, action: z.literal("request_changes"), revision, reasons, note: said("Say what to fix"), hide: z.boolean().optional(), seconds }).strict(),
  z.object({ ...target, action: z.literal("approve"), revision, checked: z.literal(true, "Confirm the checks first"), note: words(1000).optional(), seconds }).strict(),
  z.object({ ...target, action: z.literal("restore"), revision, note: said("Say why") }).strict(),
  z.object({ ...target, action: z.literal("hide"), reason: said("Say why") }).strict(),
  z.object({ ...target, action: z.literal("show"), note: said("Say why") }).strict(),
  z
    .object({
      ...target,
      action: z.literal("note"),
      revision,
      noteKind: z.enum(NOTE_KINDS),
      /** Another question, or a block in this section. */
      about: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/).optional(),
      note: words(1000).default(""),
      /** The reviewer's own check, for an independent review. */
      checked: z.literal(true).optional(),
      seconds,
    })
    .strict()
    .refine((input) => input.noteKind !== "independent" || input.checked === true, "Confirm the checks first"),
]).refine(({ kind, ref, topicId }) => kind === "plan" ? ref === topicId : !ref.includes("."), "Check the item ID");
export type ItemAction = z.infer<typeof actionSchema>;

export async function runAction(entry: CourseEntry, actor: Actor, input: ItemAction, now = new Date()): Promise<Item> {
  const { kind, topicId, ref, version } = input;
  const course = entry.edition.key as CourseKey;
  const at: ItemRef = { course, kind, topicId, ref };
  if (kind === "figure" && (input.action === "save" || input.action === "submit")) {
    throw new ContentError(422, "Draw the figure with the kit first.");
  }
  // Only a topic with skills and mix-ups set up can take new questions.
  const writing = input.action === "save" || input.action === "submit";
  const create = writing && (kind === "plan"
    ? courseSettings.asTopics(entry.edition).some((t) => t.id === topicId)
    : kind === "question" && plannedCourse(entry, await listItems(course)).banks.some((b) => b.topicId === topicId));
  switch (input.action) {
    case "submit_figure":
      // The request names a saved draft by version. Only the server supplies the drawing.
      return changeItem(at, version, (item) => {
        if (!item.draft) throw new ContentError(409, "There is no figure draft.");
        const { by, origin, body, note } = item.draft;
        if (origin === "code") throw new ContentError(409, "Seed figures already have a revision.");
        return submit(item, { ...by, origin, canReview: false }, { body, note }, now);
      });
    case "save":
      return changeItem(at, version, (item) => saveDraft(item, actor, { ...input, body: input.body as unknown as Body }, now), { create });
    case "submit": {
      const { body } = await readyBody(entry, at, input.body);
      return changeItem(at, version, (item) => submit(item, actor, { ...input, body }, now), { create });
    }
    case "discard":
      return changeItem(at, version, (item) => discardDraft(item, actor, now));
    case "request_changes":
      return changeItem(at, version, (item) => requestChanges(item, actor, input, now));
    case "approve":
      if (actor.canReview) await stillPasses(entry, at, input.revision);
      return changeItem(at, version, (item) => approve(item, actor, input, now));
    case "restore":
      if (actor.canReview) await stillPasses(entry, at, input.revision);
      return changeItem(at, version, (item) => restore(item, actor, input, now));
    case "hide":
      return changeItem(at, version, (item) => hideItem(item, actor, input, now));
    case "show":
      if (actor.canReview) await stillPasses(entry, at, (await getItem(at))?.approvals.at(-1)?.revision ?? 0);
      return changeItem(at, version, (item) => showItem(item, actor, input, now));
    case "note": {
      // A question is only "different from" one that exists, and the note is tied to the version of it students get.
      const other =
        input.noteKind === "distinct" && input.about
          ? (await listItems(course)).find((i) => i.kind === "question" && i.topicId === topicId && i.ref === input.about)
          : undefined;
      if (input.noteKind === "distinct" && (!other || liveRevision(other) === null)) {
        throw new ContentError(422, "That other question isn’t one students get.");
      }
      const aboutRevision = other ? (liveRevision(other) ?? undefined) : undefined;
      return changeItem(at, version, (item) => {
        if (input.noteKind === "shared") {
          const body = item.kind === "section" ? (revisionOf(item, input.revision)?.body as SectionBody | undefined) : undefined;
          const names = [...(body?.blocks ?? []).flatMap((b) => b.id ?? []), ...(body?.quick.points ?? []).map((_, i) => quickRef(i))];
          if (!input.about || !names.includes(input.about)) throw new ContentError(422, "That isn’t in this version of the section.");
        }
        const { revision, about, note, seconds } = input;
        return addNote(item, actor, { revision, kind: input.noteKind, about, aboutRevision, note, seconds }, now);
      });
    }
  }
}

/* --------------------------------- Routes --------------------------------- */

const noStore = { headers: { "Cache-Control": "no-store" } };

/** Checks the pilot, access, origin and body, then turns expected failures into messages. */
export function courseStaffRoute<S extends z.ZodType<{ course: string }>>(
  schema: S,
  { section = "courses", routeKey }: { section?: AdminSectionKey; routeKey: string },
  run: (entry: CourseEntry, input: z.infer<S>, actor: Actor) => Promise<unknown>,
) {
  return async function POST(req: Request): Promise<Response> {
    const raw: unknown = await req.json().catch(() => null);
    const key = (raw as { course?: unknown } | null)?.course;
    const entry = typeof key === "string" ? staffCourse(key) : null;
    if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const auth = await authorizeAdminApi(req, { section, rateLimit: { routeKey: `admin-courses-${routeKey}` } });
    if (auth instanceof Response) return auth;
    const denied = enforceSameOrigin(req);
    if (denied) return denied;

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    try {
      return NextResponse.json((await run(entry, parsed.data, await staffActor(auth))) ?? { ok: true }, noStore);
    } catch (error) {
      if (error instanceof ContentError) {
        const { message, code, problems } = error;
        return NextResponse.json({ error: message, ...(code && { code }), ...(problems && { problems }) }, { status: error.status });
      }
      console.error("Course content error:", error);
      return NextResponse.json({ error: "Something went wrong. Nothing was changed." }, { status: 500 });
    }
  };
}
