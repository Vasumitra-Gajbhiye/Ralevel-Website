// Reads a number a student typed. It matches one fixed pattern and never
// evaluates an expression. Client-safe, so the page can point out a slip in
// typing before anything is sent.

import { parseUnit, type UnitId } from "./units";

export const NUMBER_MAX = 40;

export type ParsedNumber =
  | {
      ok: true;
      value: number;
      /** The most figures the text could claim. */
      figures: number;
      /** The power of ten of the last digit written: −1 for "14.7", 0 for "20", 1 for "1.20e3". */
      place: number;
      /**
       * Zeros ending a whole number with no decimal point, as in "1200". Each
       * may be a figure or only a place holder, and the text can't say which.
       */
      zeros: number;
      unit: UnitId | null;
      /** The unit exactly as typed after the number, capitals kept. Null when none was typed. */
      unitText: string | null;
    }
  | { ok: false; message: string };

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
// The power needs a "^", so "5 x 100" is never read as 5 × 10⁰.
const PATTERN = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,3})|[x×*]10\^([+-]?\d{1,3}))?([a-zμµΩΩ°%].*)?$/i;

const normalise = (text: string) =>
  text
    // "10³" and "10⁻³", but not the powers inside a unit.
    .replace(/([x×*]\s*10\s*)(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/gi, (_, base: string, minus: string, power: string) =>
      `${base}^${minus && "-"}${[...power].map((c) => SUPERSCRIPTS.indexOf(c)).join("")} `,
    )
    .replace(/[−–—]/g, "-")
    .trim();

export function parseNumber(text: string): ParsedNumber {
  const clean = normalise(text);
  if (!clean) return { ok: false, message: "Enter a number first." };
  if (clean.length > NUMBER_MAX) return { ok: false, message: "That’s too long. Enter one number." };
  if (/\d\s*,\s*\d/.test(clean)) return { ok: false, message: "Leave out commas. Use a full stop for a decimal point." };
  // "1 200" could be two numbers, so it isn't joined up.
  if (/\d\s+\d/.test(clean.replace(/[x×*]\s*10/gi, "x10"))) return { ok: false, message: "Leave out spaces inside the number." };
  const match = PATTERN.exec(clean.replace(/\s+/g, ""));
  if (!match) return { ok: false, message: "Enter one number, such as 4.5, −2 or 1.2 × 10^3." };
  const [, sign, digits, e, power, tail] = match;
  const unit = tail ? parseUnit(tail) : null;
  if (tail && !unit) return { ok: false, message: "Enter just the number, then choose a unit." };
  const value = Number(`${sign}${digits}e${e ?? power ?? 0}`);
  if (!Number.isFinite(value)) return { ok: false, message: "That number is too large." };
  // A zero value has no significant figures to count, so don't ask for more.
  const figures = value === 0 ? Infinity : digits.replace(".", "").replace(/^0+/, "").length;
  const [whole, fraction] = digits.split(".");
  const place = Number(e ?? power ?? 0) - (fraction?.length ?? 0);
  const zeros = fraction === undefined && value !== 0 ? whole.length - whole.replace(/0+$/, "").length : 0;
  return { ok: true, value: value === 0 ? 0 : value, figures, place, zeros, unit, unitText: tail ?? null };
}
