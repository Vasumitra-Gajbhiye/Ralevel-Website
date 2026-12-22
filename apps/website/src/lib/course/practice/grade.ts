// Marks one answer against one question revision. Pure, and only ever run on
// the server, because it reads the answer.

import type { ChoiceQuestion, NumberQuestion, Question } from "../questions/types";
import { parseNumber } from "./number";
import { type Typed, writes } from "./precision";
import type { AnswerInput } from "./types";
import { isUnitId, unitMd, UNITS, type UnitId } from "./units";

export type Grade =
  | { valid: true; correct: boolean; reply: string; misconception?: string }
  | { valid: false; field: "choice" | "text" | "unit"; message: string };

/** Absorbs binary rounding, so 0.3 is within 0.1 of 0.2. */
const EPSILON = 1e-9;
const near = (a: number, b: number, tolerance: number) =>
  Math.abs(a - b) <= tolerance + EPSILON * Math.max(1, Math.abs(b));

type Answer = NumberQuestion["answer"];

/**
 * Whether a number typed in some unit is the right answer. `factor` turns the
 * answer's unit into the typed one, so an exact answer is judged at the
 * precision the student wrote, in their unit.
 */
export function accepts(answer: Answer, typed: Typed, factor = 1): boolean {
  const { marking } = answer;
  if (!marking) return near(typed.value / factor, answer.value, answer.tolerance ?? 0);
  if (marking.rule === "measured") return near(typed.value / factor, answer.value, marking.range);
  return writes(typed, answer.value * factor, answer.figures);
}

/** Whether it shows a known mix-up. A range when the slip has one, or the old revision used them. */
function showsSlip(answer: Answer, slip: NumberQuestion["slips"][number], typed: Typed, factor: number): boolean {
  const range = slip.tolerance ?? (answer.marking ? undefined : answer.tolerance);
  return range === undefined ? writes(typed, slip.value * factor) : near(typed.value / factor, slip.value, range);
}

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
    const slip = question.slips.find((s) => showsSlip(answer, s, parsed, 1));
    if (slip) return { valid: true, correct: false, reply: slip.reply, misconception: slip.misconception };
    return {
      valid: true,
      correct: false,
      reply: accepts(answer, parsed)
        ? `The number is right, but the unit isn’t. ${unitMd(unit)} measures ${given.measures}. This answer is in ${unitMd(answer.unit)}.`
        : question.otherwise,
    };
  }

  // One of the answer's unit, in the unit the student typed.
  const factor = expected.si / given.si;
  const value = parsed.value / factor;
  if (accepts(answer, parsed, factor)) return { valid: true, correct: true, reply: question.right };
  const slip = question.slips
    .filter((s) => showsSlip(answer, s, parsed, factor))
    .sort((a, b) => Math.abs(value - a.value) - Math.abs(value - b.value))[0];
  if (slip) return { valid: true, correct: false, reply: slip.reply, misconception: slip.misconception };
  // The right number in another unit of the same kind, such as 0.9 m for 0.9 km.
  if (unit !== answer.unit && accepts(answer, parsed)) {
    return { valid: true, correct: false, reply: `Check the unit. The answer is ${answer.md}, not in ${unitMd(unit)}.` };
  }
  return { valid: true, correct: false, reply: question.otherwise };
}

export const grade = (question: Question, input: AnswerInput): Grade =>
  question.format === "choice" ? gradeChoice(question, input) : gradeNumber(question, input);
