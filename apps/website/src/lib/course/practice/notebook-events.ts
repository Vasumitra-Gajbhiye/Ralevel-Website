// What the mistake notebook says happened, as events. The notebook is the
// server's own reading of every answer, so a due check, a delayed answer and a
// cleared idea are taken from it and never guessed by the page. Each event's ID
// is made from what happened, so loading the notebook again adds nothing.
// Pure and client-safe.

import { daysBetween } from "@/lib/study/days";
import { shortHash, type StudyEvents } from "../track";
import type { Notebook } from "./notebook-types";

type Derived = {
  [E in "review_due" | "practice_answer_classed" | "mistake_cleared"]: { event: E; props: StudyEvents[E] };
}["review_due" | "practice_answer_classed" | "mistake_cleared"];

export function notebookEvents(course: string, { today, items }: Notebook): Derived[] {
  const out: Derived[] = [];
  for (const item of items) {
    const { skill } = item;
    if ((item.status === "due" || item.status === "gap") && item.due <= today) {
      // With no new question left the student can't take the check. That is our shortage, and is counted apart.
      out.push({ event: "review_due", props: { course, id: `${skill}:${item.due}`, skill, due: item.due, available: item.status === "due" } });
    }
    if (item.status === "cleared" && item.clearedOn) {
      out.push({
        event: "mistake_cleared",
        props: {
          course,
          id: `${skill}:${item.clearedOn}`,
          skill,
          missed: item.missedOn,
          cleared: item.clearedOn,
          days: daysBetween(item.missedOn, item.clearedOn),
        },
      });
    }
    for (const answer of item.answers ?? []) {
      out.push({
        event: "practice_answer_classed",
        props: {
          course,
          // A short number for the question keeps two answers on one idea apart, without naming the question.
          id: `${answer.day}:${answer.kind}:${shortHash(answer.question)}`,
          skill,
          kind: answer.kind,
          outcome: answer.correct ? "right" : "wrong",
          hint: answer.hint,
          on: answer.day,
        },
      });
    }
  }
  return out;
}
