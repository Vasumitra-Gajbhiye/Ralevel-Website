// How a number answer is marked, in words, for staff pages. Client-safe.

import type { NumberQuestion } from "../questions/types";

type Answer = Pick<NumberQuestion["answer"], "value" | "marking" | "tolerance" | "figures">;

/** One or two sentences a reviewer can check against the question. */
export function markingWords(answer: Answer, unit: string): string {
  const figures = answer.figures ? ` The student must give at least ${answer.figures} significant figures.` : "";
  const { marking } = answer;
  if (!marking) {
    return `Old rule: anything within ${answer.tolerance ?? "?"} ${unit} of ${answer.value} ${unit} is marked right. A value that is merely close passes.${figures}`;
  }
  if (marking.rule === "measured") {
    return `Read from a graph: anything within ${marking.range} ${unit} of ${answer.value} ${unit} is marked right. Why: ${marking.reason}${figures}`;
  }
  return `Worked out exactly: ${answer.value} ${unit} is marked right, and so is a correct rounding of it that keeps at least ${answer.figures ?? 2} significant figures. A value that is merely close is wrong.${figures}`;
}
