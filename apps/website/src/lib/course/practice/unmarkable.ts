// What stops an answer being marked at all, decided only from what the student
// can see. It reads nothing about the right answer, so the browser runs it too
// and a slip of the keyboard never leaves the page. The server runs the same
// code, so the two can't disagree.

import { type ParsedNumber, parseNumber } from "./number";
import { MAX_FIGURES } from "./precision";
import type { AnswerInput } from "./types";
import { isUnitId, type UnitId } from "./units";

export type Unmarkable = { field: "choice" | "text" | "unit"; message: string };

type Asked = { format: "choice"; choices: readonly { id: string }[] } | { format: "number"; units: readonly UnitId[] };

export type ReadNumber =
  | ({ ok: false } & Unmarkable)
  | { ok: true; parsed: Extract<ParsedNumber, { ok: true }>; unit: UnitId };

/** The number and unit a student gave, or what is missing from them. */
export function readNumber(units: readonly UnitId[], input: AnswerInput): ReadNumber {
  const parsed = parseNumber(input.text ?? "");
  if (!parsed.ok) return { ok: false, field: "text", message: parsed.message };
  // Past this, binary rounding is no longer small beside the last digit typed, so no mark would be safe.
  if (Number.isFinite(parsed.figures) && parsed.figures > MAX_FIGURES) {
    return { ok: false, field: "text", message: `Give no more than ${MAX_FIGURES} significant figures.` };
  }
  const chosen = input.unit || null;
  if (chosen && !isUnitId(chosen)) return { ok: false, field: "unit", message: "Choose one of these units." };
  if (chosen && parsed.unit && chosen !== parsed.unit) {
    return { ok: false, field: "unit", message: "The unit you typed doesn’t match the one you chose." };
  }
  const unit = (chosen as UnitId | null) ?? parsed.unit ?? (units.length === 1 && units[0] === "unitless" ? "unitless" : null);
  if (!unit) return { ok: false, field: "unit", message: "Choose a unit too." };
  if (!units.includes(unit)) return { ok: false, field: "unit", message: "Choose one of these units." };
  return { ok: true, parsed, unit };
}

/** Null when the answer can be sent for marking. */
export function unmarkable(question: Asked, input: AnswerInput): Unmarkable | null {
  if (question.format === "choice") {
    if (!input.choice) return { field: "choice", message: "Choose an answer first." };
    if (!question.choices.some((c) => c.id === input.choice)) return { field: "choice", message: "Choose one of these answers." };
    return null;
  }
  const read = readNumber(question.units, input);
  return read.ok ? null : { field: read.field, message: read.message };
}
