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
//
// How exactly this can be done. The exact value is held as a binary number,
// good to about 16 figures, and working it out or changing its unit can lose a
// few of those. So:
//  - `NOISE` is the only allowance, one part in 10¹². It is there for binary
//    rounding and nothing else. It was one part in 10⁹, which marked
//    5.000000004 right for 5 and 17.32050809 right for 10√3 (the correct
//    rounding is 17.32050808), and widened "ties" as numbers grew.
//  - A number written to more than `MAX_FIGURES` significant figures is not
//    marked at all. Past that, the allowance would no longer be small beside
//    the last digit typed. The student is told before anything is sent.

/** The only allowance: binary rounding, such as 14.715 being stored a hair under. Relative. */
export const NOISE = 1e-12;

/** The most significant figures a typed number may have and still be marked. */
export const MAX_FIGURES = 10;

/** The same number, apart from binary rounding. Not a tolerance on the answer. */
export const same = (a: number, b: number) => Math.abs(a - b) <= NOISE * Math.max(Math.abs(a), Math.abs(b));

/** `value` in units of 10^place, without dividing by an inexact 0.01. */
const scaled = (value: number, place: number) => (place < 0 ? value * 10 ** -place : value / 10 ** place);

/** Significant figures of `exact` that are kept when it is rounded at 10^place. */
export const figuresKept = (exact: number, place: number) => (exact === 0 ? Infinity : Math.floor(Math.log10(Math.abs(exact)) + NOISE) - place + 1);

export type Typed = { value: number; place: number; zeros: number };

/** How many significant figures the typed digits run to, counting every zero written. 0 for zero. */
export const figuresTyped = (typed: Typed) => (typed.value === 0 ? 0 : Math.floor(Math.log10(Math.abs(typed.value)) + NOISE) - typed.place + 1);

/**
 * Whether `typed`, read as ending at 10^place, is `exact` rounded there. The
 * typed number is a whole count of that place, and rounding is right when the
 * exact value is no more than half a count away. At exactly half, both
 * neighbours are right. Beyond the supported precision nothing is right.
 */
function roundedAt(typed: Typed, exact: number, place: number): boolean {
  const target = scaled(exact, place);
  if (Math.abs(target) >= 10 ** (MAX_FIGURES + 1)) return false;
  const count = Math.round(scaled(typed.value, place));
  return Math.abs(target - count) <= 0.5 + NOISE * Math.max(1, Math.abs(target));
}

/**
 * Whether `typed` is the exact value, or a correct rounding of it that keeps
 * at least `figures` significant figures. Both are in the same unit.
 */
export function writes(typed: Typed, exact: number, figures = 2): boolean {
  if (figuresTyped(typed) > MAX_FIGURES) return false;
  if (same(typed.value, exact)) return true;
  // Each trailing zero of a whole number may be where the rounding stopped.
  for (let place = typed.place; place <= typed.place + typed.zeros; place++) {
    if (figuresKept(exact, place) < Math.max(1, figures)) break;
    if (roundedAt(typed, exact, place)) return true;
  }
  return false;
}

/**
 * Whether `typed` is the exact value rounded correctly, but to fewer than
 * `figures` significant figures: 20 for 19.6 when two are asked for. It is
 * still marked wrong. This only chooses what the student is told.
 */
export function roundsTooFar(typed: Typed, exact: number, figures = 2): boolean {
  if (exact === 0 || figuresTyped(typed) > MAX_FIGURES || writes(typed, exact, figures)) return false;
  for (let place = typed.place; place <= typed.place + typed.zeros; place++) {
    const kept = figuresKept(exact, place);
    // Rounded to nothing at all, such as 0 for 0.4, is not a rounding worth naming.
    if (kept >= 1 && kept < Math.max(1, figures) && roundedAt(typed, exact, place)) return true;
  }
  return false;
}
