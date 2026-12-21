import { describe, expect, it } from "vitest";
import { evaluate, formatResult } from "../calculator";

function value(input: string) {
  const result = evaluate(input);
  if (!result.ok) throw new Error(`not ok: ${input}`);
  return result.value;
}

describe("evaluate", () => {
  it("handles precedence and operators", () => {
    expect(value("2+3×4")).toBe(14);
    expect(value("(2+3)*4")).toBe(20);
    expect(value("10÷4")).toBe(2.5);
    expect(value("7−10")).toBe(-3);
    expect(value("0.1+0.2")).toBe(0.3);
  });

  it("reads decimals and scientific notation", () => {
    expect(value(".5+1.")).toBe(1.5);
    expect(value("3e2")).toBe(300);
    expect(value("1.5E-3")).toBe(0.0015);
    expect(value("2×10^−3")).toBe(0.002);
  });

  it("supports implicit multiplication", () => {
    expect(value("2(3+1)")).toBe(8);
    expect(value("(1+1)(2+2)")).toBe(8);
    expect(value("2sin(30)")).toBeCloseTo(1, 12);
    expect(value("2√9")).toBe(6);
  });

  it("binds ^ tighter than unary minus and right to left", () => {
    expect(value("-3^2")).toBe(-9);
    expect(value("2^3^2")).toBe(512);
    expect(value("2^-1")).toBe(0.5);
    expect(value("−(2+1)")).toBe(-3);
  });

  it("supports squares and roots", () => {
    expect(value("5²")).toBe(25);
    expect(value("(1+2)²")).toBe(9);
    expect(value("√16")).toBe(4);
    expect(value("√(9+16)")).toBe(5);
    expect(value("√4²")).toBe(4);
  });

  it("works in degrees", () => {
    expect(value("sin(30)")).toBeCloseTo(0.5, 12);
    expect(value("cos 60")).toBeCloseTo(0.5, 12);
    expect(value("tan(45)")).toBeCloseTo(1, 12);
    expect(value("sin⁻¹(0.5)")).toBeCloseTo(30, 10);
    expect(value("cos⁻¹(0.5)")).toBeCloseTo(60, 10);
    expect(value("tan⁻¹(1)")).toBeCloseTo(45, 10);
    expect(value("sin(30)²")).toBeCloseTo(0.25, 12);
  });

  it("cleans float noise", () => {
    expect(value("cos(90)")).toBe(0);
    expect(value("sin(180)")).toBe(0);
    expect(value("tan(180)")).toBe(0);
    expect(value("cos(270)")).toBe(0);
  });

  it("rejects bad input", () => {
    for (const bad of [
      "",
      "   ",
      "tan(90)",
      "tan(270)",
      "1/0",
      "1÷(2−2)",
      "10^400",
      "1e999",
      "(1+2))",
      "2+",
      "*3",
      "2 3",
      "()",
      "√(−1)",
      "sin⁻¹(2)",
      "2$3",
      "abc",
      "1.2.3",
      "1".repeat(81),
    ]) {
      expect(evaluate(bad).ok, bad).toBe(false);
    }
  });

  it("auto-closes missing brackets", () => {
    expect(value("2×(3+4")).toBe(14);
    expect(value("sin(30")).toBeCloseTo(0.5, 12);
  });

  it("accepts exactly 80 characters", () => {
    expect(value("1" + "+0".repeat(39))).toBe(1);
  });
});

describe("formatResult", () => {
  it("keeps at most 6 significant figures", () => {
    expect(formatResult(1 / 3)).toBe("0.333333");
    expect(formatResult(123456.789)).toBe("123457");
    expect(formatResult(2.5)).toBe("2.5");
    expect(formatResult(100)).toBe("100");
    expect(formatResult(0)).toBe("0");
  });

  it("uses a real minus sign", () => {
    expect(formatResult(-4.5)).toBe("−4.5");
  });

  it("uses powers of ten for tiny and huge values", () => {
    expect(formatResult(0.000012)).toBe("1.2×10^−5");
    expect(formatResult(-0.000012)).toBe("−1.2×10^−5");
    expect(formatResult(6.02e23)).toBe("6.02×10^23");
    expect(formatResult(1e7)).toBe("1×10^7");
    expect(formatResult(9999999)).toBe("10000000");
    expect(formatResult(0.0001)).toBe("0.0001");
  });

  it("evaluates back to about the same number", () => {
    for (const n of [
      0, 1, -1, 0.5, 1 / 3, -2 / 7, 123456.789, 9.81, 299792458, 6.62607e-34,
      1.6e-19, -6.02e23, 0.000012345678, 9999999.4, 0.00009999999,
    ]) {
      const back = value(formatResult(n));
      if (n === 0) expect(back).toBe(0);
      else expect(Math.abs(back - n) / Math.abs(n)).toBeLessThan(1e-5);
    }
  });
});
