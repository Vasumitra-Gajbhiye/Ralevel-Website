import "server-only";

// The lessons and questions in code are where every item starts: revision 1,
// waiting for a reviewer. They are copied to the database the first time
// anyone acts on one, and from then on the database is what counts. Editing
// the files later changes nothing that already has a record.

import { courseSettings } from "../settings";
import { kinematicsFigures } from "../figures/kinematics";
import { renderFigure } from "../figures/draw";
import type { CourseKey } from "../ids";
import { lessonHistory } from "../lessons";
import { questionBanks } from "../questions";
import type { Question } from "../questions/types";
import { findEntry } from "../registry";
import { topicPlanSchema } from "./plan";
import type { SectionBody, Body, Item, ActiveItemKind, QuestionBody } from "./types";

export const itemId = (course: string, kind: ActiveItemKind, ref: string, topicId: string) =>
  `${course}:${kind === "section" ? `section:${topicId}` : kind}:${ref}`;

const SEED_AUTHOR = { userId: "code", name: "First draft" };
/** Fixed, so a seed reads the same every time. */
const SEED_DATE = new Date("2026-12-21T00:00:00Z");

export const newItem = (course: string, kind: ActiveItemKind, ref: string, topicId: string): Item => ({
  _id: itemId(course, kind, ref, topicId),
  course,
  topicId,
  kind,
  ref,
  version: 0,
  revisions: [],
  review: null,
  approvals: [],
  draft: null,
  hidden: [],
  history: [],
});

type Draft = { body: Body; /** What it changed, for the reviewer. Empty on the first. */ note: string };

/** `drafts` are the code's revisions, 1 first. The newest waits for a reviewer. */
const seeded = (item: Item, ...drafts: Draft[]): Item => ({
  ...item,
  revisions: drafts.map(({ body, note }, i) => ({ revision: i + 1, body, by: SEED_AUTHOR, at: SEED_DATE, origin: "code", note: i ? note : "", source: "" })),
  review: { revision: drafts.length, status: "waiting" },
});

/** What a later revision of a question in the code changed, for the reviewer, unless its bank says so itself. */
const NOTES: Record<number, string> = {
  2: "Marking only: a correct rounding of the exact answer is right, and a value merely near it is not. Text, answer and replies are unchanged.",
};

function questionBody(q: Question): QuestionBody {
  const { id: _i, revision: _r, course: _c, topicId: _t, review: _v, withdrawn: _w, ...body } = q;
  return structuredClone(body) as QuestionBody;
}

/** Every item the code and lesson plans know, including planned sections with nothing written yet. */
export function seedItems(course: CourseKey, { includeFigures = true } = {}): Item[] {
  const lessons = lessonHistory(course);
  const plans = findEntry(course)?.associations.lessons ?? [];
  const sections = plans.flatMap((plan) =>
    plan.sections.map(({ id }, i) => {
      const item = newItem(course, "section", id, plan.topicId);
      // A lesson revision that left this section alone adds nothing to its history.
      const drafts: Draft[] = [];
      for (const lesson of lessons.filter((l) => l.topicId === plan.topicId)) {
        const section = lesson.sections.find((s) => s.id === id);
        if (!section) continue;
        const { blocks, quick } = section;
        const body = structuredClone({ ...(i === 0 && { opening: lesson.opening }), blocks, quick }) as Body;
        if (JSON.stringify(body) !== JSON.stringify(drafts.at(-1)?.body)) drafts.push({ body, note: lesson.changes?.[id] ?? "" });
      }
      return drafts.length ? seeded(item, ...drafts) : item;
    }),
  );
  const questions = questionBanks(course).flatMap((bank) =>
    bank.questions
      .filter((q) => q.revision === 1)
      .map((q) => {
        const later = bank.questions.filter((r) => r.id === q.id && r.revision > 1).sort((a, b) => a.revision - b.revision);
        return seeded(newItem(course, "question", q.id, bank.topicId), ...[q, ...later].map((r) => ({ body: questionBody(r), note: bank.notes?.[`${r.id}@${r.revision}`] ?? NOTES[r.revision] ?? "" })));
      }),
  );
  const figures = includeFigures && course === courseSettings.key ? figureSeeds(course) : [];
  const outlines = plans.map(({ topicId, sections: planned, evidence }) => {
    const topic = findEntry(course)!.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === topicId)!;
    const { skills, misconceptions, checks, reserves, smaller } = questionBanks(course).find((b) => b.topicId === topicId)!;
    const body = topicPlanSchema.parse({
      topicId, points: topic.points, evidence, skills, misconceptions, checks, reserves, smaller,
      sections: planned.map((section) => {
        const last = sections.find((i) => i.topicId === topicId && i.ref === section.id)?.revisions.at(-1)?.body as SectionBody;
        const parts = last.blocks.flatMap((b) => b.kind === "goal" ? [{ id: b.id, title: b.title, scope: b.scope, done: b.done }] : []);
        return { ...section, parts };
      }),
    });
    return seeded(newItem(course, "plan", topicId, topicId), { body, note: "" });
  });
  return [...sections, ...questions, ...outlines, ...figures];
}

/** A question nobody has written yet. */
export const newQuestionItem = (course: string, topicId: string, ref: string) => newItem(course, "question", ref, topicId);

// Compile once per Node process. Each caller gets a fresh item as for the
// other seeds. The seven candidates start in review with no approvals.
let drawings: Item[] | undefined;
function figureSeeds(course: CourseKey) {
  drawings ??= kinematicsFigures.map((source) => {
    const { svg, findings } = renderFigure(source);
    if (findings.some((f) => f.level === "problem")) throw new Error("Check figure " + source.id);
    const item = newItem(course, "figure", source.id, courseSettings.model.topicId);
    return seeded(item, { body: { source, sourceRevision: 1, svg }, note: "" });
  });
  return structuredClone(drawings);
}
