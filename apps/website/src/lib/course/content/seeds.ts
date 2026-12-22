import "server-only";

// The lessons and questions in code are where every item starts: revision 1,
// waiting for a reviewer. They are copied to the database the first time
// anyone acts on one, and from then on the database is what counts. Editing
// the files later changes nothing that already has a record.

import type { CourseKey } from "../ids";
import { lessonRevisions } from "../lessons";
import { questionBanks } from "../questions";
import type { Question } from "../questions/types";
import { findEntry } from "../registry";
import type { Body, Item, ItemKind, QuestionBody } from "./types";

export const itemId = (course: string, kind: ItemKind, ref: string, topicId: string) =>
  `${course}:${kind === "section" ? `section:${topicId}` : "question"}:${ref}`;

const SEED_AUTHOR = { userId: "code", name: "First draft" };
/** Fixed, so a seed reads the same every time. */
const SEED_DATE = new Date("2026-12-21T00:00:00Z");

const blank = (course: string, kind: ItemKind, ref: string, topicId: string): Item => ({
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

/** `bodies` are the code's revisions, 1 first. The newest waits for a reviewer. */
const seeded = (item: Item, ...bodies: Body[]): Item => ({
  ...item,
  revisions: bodies.map((body, i) => ({ revision: i + 1, body, by: SEED_AUTHOR, at: SEED_DATE, origin: "code", note: i ? NOTES[i + 1] ?? "" : "", source: "" })),
  review: { revision: bodies.length, status: "waiting" },
});

/** What a later revision in the code changed, for the reviewer. */
const NOTES: Record<number, string> = {
  2: "Marking only: a correct rounding of the exact answer is right, and a value merely near it is not. Text, answer and replies are unchanged.",
};

function questionBody(q: Question): QuestionBody {
  const { id: _i, revision: _r, course: _c, topicId: _t, review: _v, withdrawn: _w, ...body } = q;
  return structuredClone(body) as QuestionBody;
}

/** Every item the code and lesson plans know, including planned sections with nothing written yet. */
export function seedItems(course: CourseKey): Item[] {
  const lessons = lessonRevisions(course);
  const plans = findEntry(course)?.associations.lessons ?? [];
  const sections = plans.flatMap((plan) => {
    const lesson = lessons.find((l) => l.topicId === plan.topicId);
    return plan.sections.map(({ id }, i) => {
      const item = blank(course, "section", id, plan.topicId);
      const section = lesson?.sections.find((s) => s.id === id);
      if (!section) return item;
      const { blocks, quick } = section;
      return seeded(item, structuredClone({ ...(i === 0 && lesson && { opening: lesson.opening }), blocks, quick }) as Body);
    });
  });
  const questions = questionBanks(course).flatMap((bank) =>
    bank.questions
      .filter((q) => q.revision === 1)
      .map((q) => {
        const later = bank.questions.filter((r) => r.id === q.id && r.revision > 1).sort((a, b) => a.revision - b.revision);
        return seeded(blank(course, "question", q.id, bank.topicId), ...[q, ...later].map(questionBody));
      }),
  );
  return [...sections, ...questions];
}

/** A question nobody has written yet. */
export const newQuestionItem = (course: string, topicId: string, ref: string) => blank(course, "question", ref, topicId);
