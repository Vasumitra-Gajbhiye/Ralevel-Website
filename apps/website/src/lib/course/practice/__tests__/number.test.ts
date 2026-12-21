import { describe, expect, it } from "vitest";
import { NUMBER_MAX, parseNumber } from "../number";

const value = (text: string) => {
  const parsed = parseNumber(text);
  if (!parsed.ok) throw new Error(`not ok: ${text} (${parsed.message})`);
  return parsed.value;
};
const rejected = (text: string) => expect(parseNumber(text).ok, text).toBe(false);

describe("parseNumber", () => {
  it("reads zero, and never gives back a negative zero", () => {
    for (const text of ["0", "0.0", "-0", "−0", "0e5", "-0.0e3"]) expect(Object.is(value(text), 0), text).toBe(true);
  });

  it("reads negatives written with −, – or -", () => {
    for (const text of ["-3.5", "−3.5", "–3.5", " − 3.5"]) expect(value(text), text).toBe(-3.5);
    expect(value("+3.5")).toBe(3.5);
    expect(value("−1.2×10³")).toBe(-1200);
  });

  it("reads decimals with a leading or trailing point", () => {
    expect(value(".5")).toBe(0.5);
    expect(value("5.")).toBe(5);
    expect(value("-.25")).toBe(-0.25);
    rejected(".");
    rejected("-");
  });

  it.each([
    ["1.2e3", 1200],
    ["1.2E3", 1200],
    ["1.2e+3", 1200],
    ["1e-3", 0.001],
    ["1.2 x 10^3", 1200],
    ["1.2 X 10 ^ 3", 1200],
    ["1.2 * 10^3", 1200],
    ["1.2×10^3", 1200],
    ["1.2×10³", 1200],
    ["1.2 × 10³", 1200],
    ["1.2 x 10^-3", 0.0012],
    ["1.2 x 10^−3", 0.0012],
    ["1.2×10⁻³", 0.0012],
    ["1 × 10⁻³", 0.001],
    ["6×10¹²", 6e12],
  ])("reads scientific notation %s", (text, expected) => {
    expect(value(text)).toBeCloseTo(expected, 12);
  });

  it("does not read a bare power of ten as a number", () => {
    rejected("10⁻³");
    rejected("10^-3");
    rejected("x10^3");
    rejected("1.2 x 10^");
    rejected("1.2e");
    rejected("1e3e3");
  });

  it("never turns a multiplication by 100 into a power of ten", () => {
    const parsed = parseNumber("5 x 100");
    expect(!parsed.ok || parsed.value === 500).toBe(true);
  });

  it("rejects an exponent too large for a number", () => {
    const huge = parseNumber("1e999");
    expect(huge.ok).toBe(false);
    rejected("1e9999");
  });

  it("reads a typed unit, in any form the unit list knows", () => {
    expect(parseNumber("5 m/s")).toMatchObject({ ok: true, value: 5, unit: "m/s" });
    expect(parseNumber("5m")).toMatchObject({ unit: "m" });
    expect(parseNumber("-4.5 m s⁻²")).toMatchObject({ value: -4.5, unit: "m/s2" });
    expect(parseNumber("18 km h⁻¹")).toMatchObject({ unit: "km/h" });
    expect(parseNumber("1.2×10³ m")).toMatchObject({ value: 1200, unit: "m" });
    expect(parseNumber("5e3 km")).toMatchObject({ value: 5000, unit: "km" });
    expect(parseNumber("7")).toMatchObject({ unit: null });
  });

  it("rejects a unit it doesn't know, without guessing", () => {
    for (const text of ["5 kg", "5 abc", "5 min", "5 x", "5 m/s/s/s"]) rejected(text);
  });

  it("rejects commas, even as thousands separators", () => {
    for (const text of ["1,200", "1, 200", "1,5", "12,34.5"]) rejected(text);
  });

  it("rejects spaces that could split two numbers", () => {
    for (const text of ["1 200", "1 2", "1.2 3", "1.2 x 10 3"]) rejected(text);
  });

  it("tolerates spaces that can't change the meaning", () => {
    expect(value("  12.5  ")).toBe(12.5);
    expect(value("- 5")).toBe(-5);
    expect(value("5 m")).toBe(5);
  });

  it("never evaluates an expression", () => {
    for (const text of ["2+2", "1/2", "2*3", "2^3", "(5)", "5-3", "--5", "+-5", "3.5.2", "1e3+1", "Infinity", "NaN", "0x10", "1_000", "2²", "√4", "sqrt(4)", "alert(1)", "5;6", "½"]) {
      rejected(text);
    }
  });

  it("asks for a number when there is nothing", () => {
    for (const text of ["", "   ", "\n"]) expect(parseNumber(text)).toEqual({ ok: false, message: "Enter a number first." });
  });

  it("rejects over-long input", () => {
    expect(parseNumber("1".repeat(NUMBER_MAX)).ok).toBe(true);
    const long = parseNumber("1".repeat(NUMBER_MAX + 1));
    expect(long).toMatchObject({ ok: false });
    expect(parseNumber("1".repeat(5000)).ok).toBe(false);
  });

  describe("figures: the most significant figures the text could claim", () => {
    it.each([
      ["5", 1],
      ["5.", 1],
      ["12.30", 4],
      ["-3.50", 3],
      ["0.0012", 2],
      ["0.050", 2],
      [".5", 1],
      ["1200", 4],
      ["100", 3],
      ["1.20e3", 3],
      ["1.2×10³", 2],
      ["14.715", 5],
    ])("%s has %i", (text, figures) => {
      expect(parseNumber(text)).toMatchObject({ ok: true, figures });
    });

    it("never asks more of zero, which has no figures to count", () => {
      for (const text of ["0", "0.0", "-0.000"]) expect(parseNumber(text)).toMatchObject({ figures: Infinity });
    });
  });
});
