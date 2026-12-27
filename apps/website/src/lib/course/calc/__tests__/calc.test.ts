import { describe, expect, it } from "vitest";
import {
  evaluateExpression,
  expressionIdentifiers,
  formatSigFigs,
  formatValue,
  formatWithUnit,
  parseExpression,
  PHYSICS_CONSTANTS,
  roundSigFigs,
} from "../index";

function val(expr: string, options?: Parameters<typeof evaluateExpression>[1]): number {
  const res = evaluateExpression(expr, options);
  if (!res.ok) throw new Error(`Expected ok for "${expr}": ${res.error}`);
  return res.value;
}

describe("safe calculator", () => {
  it("evaluates arithmetic with unicode and ASCII operators", () => {
    expect(val("2 + 3 × 4")).toBe(14);
    expect(val("(2 + 3) * 4")).toBe(20);
    expect(val("10 ÷ 4")).toBe(2.5);
    expect(val("7 − 10")).toBe(-3);
    expect(val("0.1 + 0.2")).toBe(0.3);
    expect(val("2^3^2")).toBe(512);
    expect(val("-3^2")).toBe(-9);
    expect(val("3²")).toBe(9);
    expect(val("2³")).toBe(8);
    expect(val("sqrt(16)")).toBe(4);
    expect(val("√(9+16)")).toBe(5);
    expect(val("abs(-4.5)")).toBe(4.5);
  });

  it("supports named variables and overrides constants when supplied", () => {
    expect(val("m * a", { vars: { m: 4, a: 2.5 } })).toBe(10);
    expect(val("0.5 * m * v^2", { vars: { m: 2, v: 3 } })).toBe(9);
    expect(val("m * g * h", { vars: { m: 2, h: 5 } })).toBeCloseTo(2 * 9.81 * 5, 10);
    // Variable overrides built-in constant (e.g. spring constant k or resistance R)
    expect(val("k * x", { vars: { k: 200, x: 0.05 } })).toBe(10);
    expect(val("I * R", { vars: { I: 0.5, R: 12 } })).toBe(6);
  });

  it("supports implicit multiplication with numbers, brackets, and identifiers", () => {
    expect(val("2x + 3y", { vars: { x: 4, y: 5 } })).toBe(23);
    expect(val("2(3 + 4)")).toBe(14);
    expect(val("2pi")).toBeCloseTo(2 * Math.PI, 10);
    expect(val("2π")).toBeCloseTo(2 * Math.PI, 10);
    expect(val("2sin(30)")).toBeCloseTo(1, 10);
  });

  it("makes degrees and radians explicit", () => {
    expect(val("sin(30)", { angleMode: "deg" })).toBeCloseTo(0.5, 12);
    expect(val("cos(90)", { angleMode: "deg" })).toBe(0);
    expect(val("sin(pi/6)", { angleMode: "rad" })).toBeCloseTo(0.5, 12);
    expect(val("cos(pi/2)", { angleMode: "rad" })).toBe(0);
    expect(val("sinr(pi/2)", { angleMode: "deg" })).toBeCloseTo(1, 12);
    expect(val("sind(30)", { angleMode: "rad" })).toBeCloseTo(0.5, 12);
    expect(val("asin(0.5)", { angleMode: "deg" })).toBeCloseTo(30, 10);
    expect(val("asinr(0.5)", { angleMode: "deg" })).toBeCloseTo(Math.PI / 6, 10);
    expect(val("asind(0.5)", { angleMode: "rad" })).toBeCloseTo(30, 10);
  });

  it("evaluates ln, log, and exp", () => {
    expect(val("exp(0)")).toBe(1);
    expect(val("exp(1)")).toBeCloseTo(Math.E, 10);
    expect(val("ln(exp(2))")).toBeCloseTo(2, 10);
    expect(val("log(1000)")).toBe(3);
    expect(evaluateExpression("ln(0)").ok).toBe(false);
    expect(evaluateExpression("ln(-5)").ok).toBe(false);
    expect(evaluateExpression("log(0)").ok).toBe(false);
    expect(evaluateExpression("log(-10)").ok).toBe(false);
  });

  it("provides Cambridge 9702 data-sheet constants", () => {
    expect(val("g")).toBe(9.81);
    expect(val("c")).toBe(3e8);
    expect(val("h")).toBe(6.63e-34);
    expect(val("e")).toBe(1.6e-19);
    expect(val("u")).toBe(1.66e-27);
    expect(val("N_A")).toBe(6.02e23);
    expect(val("R")).toBe(8.31);
    expect(val("k")).toBe(1.38e-23);
    expect(val("epsilon_0")).toBe(8.85e-12);
    expect(val("sigma")).toBe(5.67e-8);
    expect(val("G")).toBe(6.67e-11);
    expect(val("pi")).toBeCloseTo(Math.PI, 10);
    expect(Object.keys(PHYSICS_CONSTANTS)).toContain("m_e");
  });

  it("reports referenced variables and constants from parseExpression", () => {
    const parsed = parseExpression("0.5 * m * v^2 + m * g * h");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.expr.variables).toEqual(["m", "v"]);
    expect(parsed.expr.constants).toEqual(["g", "h"]);
    expect(expressionIdentifiers("m * g * h")).toEqual(["m", "g", "h"]);
  });

  it("rejects non-arithmetic, code injection, and malformed expressions", () => {
    const bad = [
      "",
      "   ",
      "1 +",
      "(1 + 2",
      "1 + 2)",
      "1/0",
      "sqrt(-1)",
      "tan(90)",
      "10^400",
      "x = 5",
      "1; 2",
      "alert(1)",
      "__proto__",
      "constructor",
      "prototype",
      "process.exit(1)",
      "globalThis",
      "eval('1+1')",
      "Function('return 1')()",
      "a.b",
      "a[0]",
      "{a:1}",
      "'1'",
      '"1"',
      "`1`",
      "1 // comment",
      "1 /* comment */",
      "1, 2",
      "max(1,2)",
      "unknownVar",
      "(".repeat(30) + "1" + ")".repeat(30),
      "1+".repeat(150) + "1",
    ];
    for (const expr of bad) {
      expect(evaluateExpression(expr).ok, `Should reject: ${expr}`).toBe(false);
    }
  });

  it("rejects tan(pi/2) in radian mode", () => {
    expect(evaluateExpression("tan(pi/2)", { angleMode: "rad" }).ok).toBe(false);
    expect(evaluateExpression("tanr(pi/2)").ok).toBe(false);
  });

  it("rejects missing or non-finite variable values", () => {
    const parsed = parseExpression("x + 1");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.expr.eval({}).ok).toBe(false);
    expect(parsed.expr.eval({ x: Number.NaN }).ok).toBe(false);
    expect(parsed.expr.eval({ x: Number.POSITIVE_INFINITY }).ok).toBe(false);
  });
});

describe("formatting helpers", () => {
  it("rounds to significant figures", () => {
    expect(roundSigFigs(12345, 3)).toBe(12300);
    expect(roundSigFigs(0.004567, 2)).toBe(0.0046);
    expect(roundSigFigs(-0.0001, 2)).toBe(-0.0001);
    expect(roundSigFigs(-0, 3)).toBe(0);
    expect(Object.is(roundSigFigs(-0, 3), 0)).toBe(true);
  });

  it("formats decimals and significant figures cleanly", () => {
    expect(formatValue(-0.0001, { maxDecimals: 2 })).toBe("0");
    expect(formatValue(-3.456, { maxDecimals: 2 })).toBe("−3.46");
    expect(formatValue(3.5, { plus: true })).toBe("+3.5");
    expect(formatSigFigs(9.81, 3)).toBe("9.81");
    expect(formatSigFigs(9.81, 2)).toBe("9.8");
    expect(formatSigFigs(3e8, 3)).toBe("3×10^8");
    expect(formatSigFigs(3e8, 3, { fixed: true })).toBe("3.00×10^8");
    expect(formatSigFigs(-6.63e-34, 3)).toBe("−6.63×10^−34");
    expect(formatSigFigs(0.0000123, 2)).toBe("1.2×10^−5");
  });

  it("formats numbers with units", () => {
    expect(formatWithUnit(9.81, "m s⁻²")).toBe("9.81\u00a0m s⁻²");
    expect(formatWithUnit(45, "°")).toBe("45°");
    expect(formatWithUnit(45, "deg")).toBe("45°");
    expect(formatWithUnit(3.2, "")).toBe("3.2");
    expect(formatWithUnit(12345, "N", { sigFigs: 2 })).toBe("12000\u00a0N");
  });
});
