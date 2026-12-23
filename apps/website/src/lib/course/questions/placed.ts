import type { LessonCheck, QuestionBank } from "./types";

/** Every question placed inside a lesson. */
export const checkRefs = (bank: Pick<QuestionBank, "checks">) => Object.values(bank.checks).flatMap((list) => list.map((c) => c.question));

/**
 * The block a check follows in a section as it is being served, or undefined
 * when it ends the section. A place that isn't in these blocks is never used,
 * so a check is shown exactly once whatever revision is on screen.
 */
export function placeOf(check: Pick<LessonCheck, "after" | "from">, revision: number, blocks: readonly (string | undefined)[]): string | undefined {
  const { after, from } = check;
  if (from && revision >= from.revision && blocks.includes(from.after)) return from.after;
  return after !== undefined && blocks.includes(after) ? after : undefined;
}

/** The DOM id of a check inside a lesson, so an activity can send a student straight to it. */
export const checkAnchor = (question: string) => `check-${question}`;

/** The key a lesson check's answer is kept under on this device. */
export const checkPlace = (course: string, question: { topicId: string; section: string; id: string }) =>
  `${course}/${question.topicId}#${question.section}/${question.id}`;
