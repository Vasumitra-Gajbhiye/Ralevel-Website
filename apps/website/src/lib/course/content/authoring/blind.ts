import { z } from "zod";
import { grade } from "../../practice/grade";
import type { Question } from "../../questions/types";
import { ContentError } from "../errors";
import type { BlindSolution, QuestionBody } from "../types";

const note = z.string().trim().min(1).max(2000);
const verdict = z.strictObject({ passed: z.boolean(), note });
export const checks = z.strictObject({
  syllabusCoverage: verdict, examplesReworked: verdict, formulaConditions: verdict,
  readingLevel: verdict, ukEnglish: verdict, originalWording: verdict,
});
export const solution = z.strictObject({
  answer: z.union([z.strictObject({ choice: z.string() }), z.strictObject({ text: z.string(), unit: z.string() })]),
  working: note, concerns: z.array(note).max(10).default([]),
});

export function prompt(q: QuestionBody) {
  const { format, prompt, graph, chart, picture } = q;
  return { format, prompt, graph, chart, picture, ...(q.format === "choice"
    ? { choices: q.choices.map(({ id, md, chart, picture }) => ({ id, md, chart, picture })) }
    : { units: q.units }) };
}

export function solve(by: string, q: QuestionBody, input: z.infer<typeof solution>): BlindSolution {
  const result = grade(q as Question, input.answer);
  if (!result.valid) throw new ContentError(422, result.message);
  const { answer, working, concerns } = input;
  return { by, answer: "choice" in answer ? answer.choice : answer.text + " " + answer.unit,
    working, concerns, agrees: result.correct && !concerns.length };
}

export function report(by: string, results: z.infer<typeof checks>): BlindSolution {
  const entries = Object.entries(results);
  const concerns = entries.filter(([, v]) => !v.passed).map(([k, v]) => k + " — " + v.note);
  return { by, concerns, agrees: !concerns.length, answer: concerns.length ? "Needs review" : "Passed",
    working: entries.map(([k, v]) => k + (v.passed ? " passed — " : " failed — ") + v.note).join("\n") };
}
