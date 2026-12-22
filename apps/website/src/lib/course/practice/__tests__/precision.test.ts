import { describe, expect, it } from "vitest";
import { parseNumber } from "../number";
import { figuresKept, figuresTyped, MAX_FIGURES, roundsTooFar, same, writes } from "../precision";

const typed = (text: string) => {
  const parsed = parseNumber(text);
  if (!parsed.ok) throw new Error(`${text}: ${parsed.message}`);
  return parsed;
};
const ok = (text: string, exact: number, figures?: number) => writes(typed(text), exact, figures);

describe("reading how precisely a number was written", () => {
  it.each([
    ["14.7", -1, 0],
    ["14.715", -3, 0],
    ["20", 0, 1],
    ["20.", 0, 0],
    ["20.0", -1, 0],
    ["1200", 0, 2],
    ["1.20e3", 1, 0],
    ["12e2", 2, 0],
    ["1.2 x 10^3", 2, 0],
    ["4.5 × 10⁻³", -4, 0],
    ["−0.05", -2, 0],
    [".5", -1, 0],
    ["0", 0, 0],
    ["100e-2", -2, 2],
  ])("%s ends at 10^%i with %i ambiguous zeros", (text, place, zeros) => {
    expect(typed(text)).toMatchObject({ place, zeros });
  });
});

describe("the exact value", () => {
  it("is right however it is written", () => {
    for (const text of ["5", "5.0", "5.000", "5e0", "0.5e1", "50e-1", "+5"]) expect(ok(text, 5), text).toBe(true);
    for (const text of ["−0.5", "-0.50", "-5e-1"]) expect(ok(text, -0.5), text).toBe(true);
    expect(ok("0", 0)).toBe(true);
    expect(ok("0.00", 0)).toBe(true);
  });

  it("absorbs binary rounding in a worked-out value", () => {
    expect(ok("-4.62", 15 - 9.81 * 2)).toBe(true);
    expect(ok("0.3", 0.1 + 0.2)).toBe(true);
    expect(same(0.1 + 0.2, 0.3)).toBe(true);
  });
});

describe("a rounded value", () => {
  it("is right at every place that keeps two significant figures", () => {
    for (const text of ["14.715", "14.72", "14.7", "15"]) expect(ok(text, 14.715), text).toBe(true);
    for (const text of ["14.76", "14.8", "14.6", "14", "16", "14.7151", "14.714"]) expect(ok(text, 14.715), text).toBe(false);
  });

  it("is wrong when it keeps only one figure", () => {
    expect(ok("10", 14.715)).toBe(false);
    expect(ok("1e1", 14.715)).toBe(false);
    expect(ok("20", 23)).toBe(false);
    expect(ok("1", 0.9)).toBe(false);
    expect(ok("-1", -0.5)).toBe(false);
    expect(ok("0", 0.4)).toBe(false);
  });

  it("must keep as many figures as the question asks for", () => {
    expect(ok("1.0", 1.00964, 3)).toBe(false);
    expect(ok("1.01", 1.00964, 3)).toBe(true);
    expect(ok("1.010", 1.00964, 3)).toBe(true);
    expect(ok("1.0096", 1.00964, 3)).toBe(true);
    expect(ok("1.014", 1.00964, 3)).toBe(false);
  });

  it("rounds negative values away from and towards zero correctly", () => {
    expect(ok("-4.6", -4.62)).toBe(true);
    expect(ok("-4.7", -4.62)).toBe(false);
    expect(ok("-4.5", -4.62)).toBe(false);
    expect(ok("4.6", -4.62)).toBe(false);
  });

  it("works for very small and very large values", () => {
    expect(ok("4.5e-3", 0.004512)).toBe(true);
    expect(ok("0.0045", 0.004512)).toBe(true);
    expect(ok("0.0046", 0.004512)).toBe(false);
    expect(ok("3.00e8", 299792458)).toBe(true);
    expect(ok("3.0 x 10^8", 299792458)).toBe(true);
    expect(ok("2.9e8", 299792458)).toBe(false);
  });
});

describe("ties", () => {
  it("accept both nearest values and nothing else", () => {
    expect(ok("20.2", 20.25)).toBe(true);
    expect(ok("20.3", 20.25)).toBe(true);
    expect(ok("20.1", 20.25)).toBe(false);
    expect(ok("20.4", 20.25)).toBe(false);
    // 14.715 is stored a hair under the tie. It is still a tie.
    expect(ok("14.71", 14.715)).toBe(true);
    expect(ok("14.72", 14.715)).toBe(true);
    expect(ok("-2.4", -2.45)).toBe(true);
    expect(ok("-2.5", -2.45)).toBe(true);
    // A tie that would leave one figure is not a rounding the rule allows.
    expect(ok("-2", -2.5)).toBe(false);
    expect(ok("-3", -2.5)).toBe(false);
  });

  it("are only exact ties", () => {
    expect(ok("20.2", 20.2501)).toBe(false);
    expect(ok("20.3", 20.2499)).toBe(false);
  });
});

describe("trailing zeros", () => {
  it("after a decimal point are claims", () => {
    expect(ok("20.0", 20.25)).toBe(false);
    expect(ok("20.20", 20.25)).toBe(false);
    expect(ok("20.250", 20.25)).toBe(true);
  });

  it("in a whole number may be place holders, down to two figures", () => {
    expect(ok("1200", 1234.5)).toBe(true);
    expect(ok("1230", 1234.5)).toBe(true);
    expect(ok("1235", 1234.5)).toBe(true);
    expect(ok("1234", 1234.5)).toBe(true);
    expect(ok("1000", 1234.5)).toBe(false);
    expect(ok("1300", 1234.5)).toBe(false);
    // With a decimal point the zeros are figures.
    expect(ok("1200.", 1234.5)).toBe(false);
    expect(ok("1200", 1234.5, 3)).toBe(false);
    expect(ok("1230", 1234.5, 3)).toBe(true);
  });
});

describe("figures kept", () => {
  it("counts from the first non-zero digit of the exact value", () => {
    expect(figuresKept(14.715, -1)).toBe(3);
    expect(figuresKept(14.715, 0)).toBe(2);
    expect(figuresKept(14.715, 1)).toBe(1);
    expect(figuresKept(0.9, 0)).toBe(0);
    expect(figuresKept(900, 0)).toBe(3);
    expect(figuresKept(1000, 3)).toBe(1);
    expect(figuresKept(0, 0)).toBe(Infinity);
  });
});

// The independent audit of Phase 7.5 found these marked right. Each failed before the allowance was cut to binary rounding.
describe("the allowance is for binary rounding and nothing else", () => {
  it("does not make a near value the same value", () => {
    expect(ok("5.000000004", 5)).toBe(false);
    expect(ok("4.999999996", 5)).toBe(false);
    expect(ok("900.0000004", 900)).toBe(false);
    expect(same(5.000000004, 5)).toBe(false);
    expect(same(5, 5)).toBe(true);
    expect(same(0, 0)).toBe(true);
    expect(same(1e-30, 0)).toBe(false);
  });

  it("does not turn a wrong last digit into a tie, however large the count of the last place", () => {
    const root = 10 * Math.sqrt(3); // 17.3205080756...
    expect(ok("17.32050808", root)).toBe(true);
    expect(ok("17.32050807", root)).toBe(false); // cut off, not rounded
    expect(ok("17.32050809", root)).toBe(false);
    expect(ok("17.3205081", root)).toBe(true);
    expect(ok("17.3205080", root)).toBe(false);
    // The same at a larger scale, where the old allowance was wider still.
    expect(ok("1732050.808", root * 1e5)).toBe(true);
    expect(ok("1732050.807", root * 1e5)).toBe(false);
    expect(ok("1732050.809", root * 1e5)).toBe(false);
  });

  it("still sees a true tie at every size the rule supports", () => {
    expect(ok("0.000125", 0.0001255)).toBe(true);
    expect(ok("0.000126", 0.0001255)).toBe(true);
    expect(ok("1234567.2", 1234567.25)).toBe(true);
    expect(ok("1234567.3", 1234567.25)).toBe(true);
    expect(ok("1234567.4", 1234567.25)).toBe(false);
    expect(ok("44.14", 0.5 * 9.81 * 3 ** 2)).toBe(true);
    expect(ok("44.15", 0.5 * 9.81 * 3 ** 2)).toBe(true);
  });

  it("marks nothing right beyond ten figures", () => {
    expect(MAX_FIGURES).toBe(10);
    expect(figuresTyped(typed("17.32050808"))).toBe(10);
    expect(figuresTyped(typed("17.320508076"))).toBe(11);
    expect(figuresTyped(typed("0.00120"))).toBe(3);
    expect(figuresTyped(typed("1200"))).toBe(4);
    expect(figuresTyped(typed("0"))).toBe(0);
    expect(ok("17.320508076", 10 * Math.sqrt(3))).toBe(false);
    expect(ok("5.0000000000", 5)).toBe(false);
  });
});

describe("rounded too far", () => {
  const far = (text: string, exact: number, figures?: number) => roundsTooFar(typed(text), exact, figures);
  it("is the right value kept to fewer figures than asked, and only that", () => {
    expect(far("20", 23)).toBe(true);
    expect(far("2e1", 19.6)).toBe(true);
    expect(far("10", 9.7)).toBe(true);
    expect(far("14.7", 14.715, 4)).toBe(true);
    expect(far("15", 14.715, 3)).toBe(true);
    // Right answers, wrong values and rounding to nothing are not it.
    expect(far("19.6", 19.6)).toBe(false);
    // 20 is 19.6 to two figures, and 2e1 is enough when one figure is asked for.
    expect(far("20", 19.6)).toBe(false);
    expect(far("2e1", 19.6, 1)).toBe(false);
    expect(far("30", 23)).toBe(false);
    expect(far("14.8", 14.715, 4)).toBe(false);
    expect(far("0", 0.4)).toBe(false);
    expect(far("0", 0)).toBe(false);
  });
});
