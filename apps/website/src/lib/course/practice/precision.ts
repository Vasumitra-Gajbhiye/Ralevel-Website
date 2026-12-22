// Whether a typed number is a correct way to write an exact value. Pure and
// client-safe: it holds no answers.
//
// The rule, in full:
//  1. The value itself is right however it is written: 5, 5.0 and 5e0.
//  2. A rounded value is right when it is the exact value rounded to the place
//     of its own last digit, and that keeps at least `figures` significant
//     figures of the exact value. 14.7 is right for 14.715, and 14.76 is not.
//  3. At an exact tie both neighbours are equally near, so both are right:
//     20.2 and 20.3 for 20.25.
//  4. A zero written after a decimal point is a claim and must be right: 20.0
//     is wrong for 20.25. Zeros ending a whole number may be place holders, so
//     900 may be 9.0 × 10², as long as two figures are still kept.
// Everything is worked out in the unit the student typed, so 0.90 km is judged
// as 0.90, never as 900.

/** Absorbs binary rounding, such as 14.715 being stored a hair under. */
const EPSILON = 1e-9;

export const same = (a: number, b: number) => Math.abs(a - b) <= EPSILON * Math.max(1, Math.abs(a), Math.abs(b));

/** `value` in units of 10^place, without dividing by an inexact 0.01. */
const scaled = (value: number, place: number) => (place < 0 ? value * 10 ** -place : value / 10 ** place);

/** The whole numbers of 10^place nearest to `exact`: one, or two at a tie. */
function nearest(exact: number, place: number): number[] {
  const s = scaled(exact, place);
  const low = Math.floor(s);
  const part = s - low;
  const slack = EPSILON * Math.max(1, Math.abs(s));
  if (Math.abs(part - 0.5) <= slack) return [low, low + 1];
  return [part > 0.5 ? low + 1 : low];
}

/** Significant figures of `exact` that are kept when it is rounded at 10^place. */
export const figuresKept = (exact: number, place: number) => (exact === 0 ? Infinity : Math.floor(Math.log10(Math.abs(exact)) + EPSILON) - place + 1);

export type Typed = { value: number; place: number; zeros: number };

/**
 * Whether `typed` is the exact value, or a correct rounding of it that keeps
 * at least `figures` significant figures. Both are in the same unit.
 */
export function writes(typed: Typed, exact: number, figures = 2): boolean {
  if (same(typed.value, exact)) return true;
  // Each trailing zero of a whole number may be where the rounding stopped.
  for (let place = typed.place; place <= typed.place + typed.zeros; place++) {
    if (figuresKept(exact, place) < Math.max(1, figures)) break;
    const mine = scaled(typed.value, place);
    if (nearest(exact, place).some((n) => Math.abs(mine - n) <= 1e-6)) return true;
  }
  return false;
}
