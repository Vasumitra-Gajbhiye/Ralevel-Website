import { expect, it } from "vitest";
import { sets, missedQuestions } from "../quick-practice";
it("provides distinct choices and one keyed answer per question", () => {
  for (const questions of Object.values(sets)) {
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBeTruthy();
      expect(q.explanation).toBeTruthy();
    }
  }
});
it("retries only missed questions from this round, in order", () => {
  const questions = sets.Physics;
  expect(missedQuestions(questions, [true, false, false, true])).toEqual(
    questions.slice(1, 3),
  );
  expect(missedQuestions(questions, [true])).toEqual([]);
});
