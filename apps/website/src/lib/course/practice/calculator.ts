// Student scientific calculator wrapper around the shared safe parser.
// Strict arithmetic only: no variables, no constants, 80-character limit,
// degrees by default, and auto-closed trailing brackets.

import { evaluateExpression, type CalcResult as SharedResult } from "../calc";

export type CalcResult = { ok: true; value: number } | { ok: false };

const MAX_LENGTH = 80;

export function evaluate(input: string): CalcResult {
  const result: SharedResult = evaluateExpression(input, {
    allowVariables: false,
    allowConstants: false,
    autoCloseParens: true,
    maxLength: MAX_LENGTH,
    angleMode: "deg",
  });
  return result.ok ? { ok: true, value: result.value } : { ok: false };
}

const minus = (text: string) => text.replace(/-/g, "−");

/** At most 6 significant figures; reads back through `evaluate`. */
export function formatResult(value: number): string {
  if (value === 0 || !Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  if (abs < 1e-4 || abs >= 1e7) {
    const [mantissa, exponent] = value.toExponential(5).split("e");
    const digits = mantissa.includes(".") ? mantissa.replace(/\.?0+$/, "") : mantissa;
    return minus(`${digits}×10^${Number(exponent)}`);
  }
  return minus(String(Number(value.toPrecision(6))));
}
