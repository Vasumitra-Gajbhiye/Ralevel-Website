// Significant-figure rounding, decimal formatting, and unit-aware formatting.
// Uses a real minus sign (−) and never emits "−0". Pure and client-safe.

const MINUS = "−";

function replaceMinus(text: string): string {
  return text.replace(/-/g, MINUS);
}

/** Round a finite number to `sigFigs` significant figures (1–12). */
export function roundSigFigs(value: number, sigFigs: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  const n = Math.min(12, Math.max(1, Math.trunc(sigFigs)));
  const rounded = Number(value.toPrecision(n));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Format a number to at most `maxDecimals` decimal places (default 2),
 * using a real minus sign and never returning "−0".
 */
export function formatValue(value: number, { maxDecimals = 2, plus = false } = {}): string {
  if (!Number.isFinite(value)) return "—";
  const factor = 10 ** Math.max(0, Math.min(8, Math.trunc(maxDecimals)));
  const rounded = Math.round(value * factor) / factor;
  if (rounded === 0) return "0";
  const sign = rounded < 0 ? MINUS : plus ? "+" : "";
  return sign + String(Math.abs(rounded));
}

/**
 * Format a number to `sigFigs` significant figures (default 3).
 * Uses powers of ten (`×10^`) for very small or very large magnitudes.
 */
export function formatSigFigs(
  value: number,
  sigFigs = 3,
  { plus = false, fixed = false }: { plus?: boolean; fixed?: boolean } = {},
): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const n = Math.min(12, Math.max(1, Math.trunc(sigFigs)));
  const abs = Math.abs(value);
  const sign = value < 0 ? MINUS : plus ? "+" : "";

  if (abs < 1e-3 || abs >= 1e6) {
    const [mantissa, exp] = abs.toExponential(n - 1).split("e");
    const digits = fixed ? mantissa : mantissa.includes(".") ? mantissa.replace(/\.?0+$/, "") : mantissa;
    return `${sign}${digits}×10^${replaceMinus(String(Number(exp)))}`;
  }

  const rounded = Number(abs.toPrecision(n));
  if (rounded === 0) return "0";
  if (!fixed) return sign + String(rounded);

  const order = Math.floor(Math.log10(rounded));
  const decimals = Math.max(0, n - 1 - order);
  return sign + rounded.toFixed(decimals);
}

/** Format a number with the right spacing for its unit (no space before ° or %). */
export function formatWithUnit(
  value: number,
  unit: string,
  opts: { sigFigs?: number; maxDecimals?: number; plus?: boolean; fixed?: boolean } = {},
): string {
  const num =
    opts.sigFigs !== undefined
      ? formatSigFigs(value, opts.sigFigs, { plus: opts.plus, fixed: opts.fixed })
      : formatValue(value, { maxDecimals: opts.maxDecimals, plus: opts.plus });
  const trimmed = unit.trim();
  if (!trimmed) return num;
  if (trimmed === "°" || trimmed === "%" || trimmed === "deg") {
    return `${num}${trimmed === "deg" ? "°" : trimmed}`;
  }
  return `${num}\u00a0${trimmed}`;
}

/** Convert a unit string such as "m s⁻¹" or "J" to safe display text, leaving superscripts intact. */
export function spokenUnit(unit: string): string {
  const map: Readonly<Record<string, string>> = {
    m: "metres",
    cm: "centimetres",
    km: "kilometres",
    mm: "millimetres",
    s: "seconds",
    ms: "milliseconds",
    kg: "kilograms",
    g: "grams",
    N: "newtons",
    J: "joules",
    W: "watts",
    Pa: "pascals",
    V: "volts",
    A: "amps",
    "Ω": "ohms",
    C: "coulombs",
    Hz: "hertz",
    K: "kelvin",
    mol: "moles",
    "°": "degrees",
    deg: "degrees",
    rad: "radians",
    "m s⁻¹": "metres per second",
    "m/s": "metres per second",
    "km h⁻¹": "kilometres per hour",
    "m s⁻²": "metres per second squared",
    "m/s²": "metres per second squared",
    "N s": "newton seconds",
    "kg m s⁻¹": "kilogram metres per second",
    "N m": "newton metres",
    "N m⁻¹": "newtons per metre",
    "kg m⁻³": "kilograms per cubic metre",
    "J kg⁻¹ K⁻¹": "joules per kilogram per kelvin",
    "J kg⁻¹": "joules per kilogram",
    "J s": "joule seconds",
    "m²": "square metres",
    "m³": "cubic metres",
    "s⁻¹": "per second",
  };
  const trimmed = unit.trim();
  return Object.hasOwn(map, trimmed) ? map[trimmed] : trimmed;
}
