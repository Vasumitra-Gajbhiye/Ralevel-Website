// Marks one answer against one question revision. Pure, and only ever run on
// the server, because it reads the answer.

import type { ChoiceQuestion, NumberQuestion, Question } from "../questions/types";
import { parseNumber } from "./number";
import type { AnswerInput } from "./types";
import { isUnitId, unitMd, UNITS, type UnitId } from "./units";

export type Grade =
  | { valid: true; correct: boolean; reply: string; misconception?: string }
  | { valid: false; field: "choice" | "text" | "unit"; message: string };

/** Absorbs binary rounding, so 0.3 is within 0.1 of 0.2. */
const EPSILON = 1e-9;
const near = (a: number, b: number, tolerance: number) =>
  Math.abs(a - b) <= tolerance + EPSILON * Math.max(1, Math.abs(b));

function gradeChoice(question: ChoiceQuestion, { choice }: AnswerInput): Grade {
  if (!choice) return { valid: false, field: "choice", message: "Choose an answer first." };
  const chosen = question.choices.find((c) => c.id === choice);
  if (!chosen) return { valid: false, field: "choice", message: "Choose one of these answers." };
  if (chosen.id === question.answer) return { valid: true, correct: true, reply: question.right };
  return { valid: true, correct: false, reply: chosen.reply ?? question.right, misconception: chosen.misconception };
}

function gradeNumber(question: NumberQuestion, input: AnswerInput): Grade {
  const { answer } = question;
  const parsed = parseNumber(input.text ?? "");
  if (!parsed.ok) return { valid: false, field: "text", message: parsed.message };
  const chosen = input.unit || null;
  if (chosen && !isUnitId(chosen)) {
    return { valid: false, field: "unit", message: "Choose one of these units." };
  }
  if (chosen && parsed.unit && chosen !== parsed.unit) {
    return { valid: false, field: "unit", message: "The unit you typed doesn’t match the one you chose." };
  }
  const unit = (chosen as UnitId | null) ?? parsed.unit;
  if (!unit) return { valid: false, field: "unit", message: "Choose a unit too." };
  if (!question.units.includes(unit)) return { valid: false, field: "unit", message: "Choose one of these units." };
  // About how the answer is written, so it gives nothing away.
  if (answer.figures && parsed.figures < answer.figures) {
    return { valid: false, field: "text", message: `Give at least ${answer.figures} significant figures.` };
  }

  const expected = UNITS[answer.unit];
  const given = UNITS[unit];
  if (given.dimension !== expected.dimension) {
    // A slip such as finding the time instead explains more than the unit does.
    const slip = question.slips.find((s) => near(parsed.value, s.value, s.tolerance ?? answer.tolerance));
    if (slip) return { valid: true, correct: false, reply: slip.reply, misconception: slip.misconception };
    const right = near(parsed.value, answer.value, answer.tolerance);
    return {
      valid: true,
      correct: false,
      reply: right
        ? `The number is right, but the unit isn’t. ${unitMd(unit)} measures ${given.measures}. This answer is in ${unitMd(answer.unit)}.`
        : question.otherwise,
    };
  }

  const value = (parsed.value * given.si) / expected.si;
  if (near(value, answer.value, answer.tolerance)) return { valid: true, correct: true, reply: question.right };
  const slip = question.slips
    .filter((s) => near(value, s.value, s.tolerance ?? answer.tolerance))
    .sort((a, b) => Math.abs(value - a.value) - Math.abs(value - b.value))[0];
  if (slip) return { valid: true, correct: false, reply: slip.reply, misconception: slip.misconception };
  // The right number in another unit of the same kind, such as 0.9 m for 0.9 km.
  if (unit !== answer.unit && near(parsed.value, answer.value, answer.tolerance)) {
    return { valid: true, correct: false, reply: `Check the unit. The answer is ${answer.md}, not in ${unitMd(unit)}.` };
  }
  return { valid: true, correct: false, reply: question.otherwise };
}

export const grade = (question: Question, input: AnswerInput): Grade =>
  question.format === "choice" ? gradeChoice(question, input) : gradeNumber(question, input);
