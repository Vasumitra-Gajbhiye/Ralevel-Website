import { z } from "zod";
import type { Finding } from "../../../content/findings";
import { id, text } from "../shared";

export const angleModeSchema = z.enum(["deg", "rad"]);
export type AngleMode = z.infer<typeof angleModeSchema>;

export const colorRoleSchema = z.enum(["cyan", "indigo", "coral"]);
export type ColorRole = z.infer<typeof colorRoleSchema>;

/** Variable identifier accepted by the safe calculator. */
export const varIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z_][a-zA-Z0-9_]{0,23}$/, "Use letters, digits and underscores, starting with a letter");

export const unitSchema = z.string().trim().min(1).max(40);

export const finiteNumber = z.number().finite();

export const quantitySliderSchema = z.strictObject({
  id: varIdSchema,
  symbol: text(24),
  name: text(80),
  unit: unitSchema,
  min: finiteNumber,
  max: finiteNumber,
  step: z.number().finite().positive(),
  start: finiteNumber,
});
export type QuantitySlider = z.infer<typeof quantitySliderSchema>;

export const presetSchema = z.strictObject({
  label: text(60),
  values: z.record(varIdSchema, finiteNumber),
});
export type WidgetPreset = z.infer<typeof presetSchema>;

// No supplied answer key: every widget computes the right answer from its settings.
export const predictionSchema = z.strictObject({
  prompt: text(2000),
  choices: z
    .array(
      z.strictObject({
        value: z.union([z.number().finite(), text(200)]),
        reply: text(1000),
      }),
    )
    .min(2)
    .max(6),
});
export type WidgetPrediction = z.infer<typeof predictionSchema>;

export const widgetTitleSchema = text(120).optional();
export const blockIdSchema = id.optional();

/** Display unit string, turning explicit dimensionless markers into "". */
export function displayUnit(unit: string): string {
  const lower = unit.trim().toLowerCase();
  if (lower === "dimensionless" || lower === "no unit" || lower === "none" || lower === "1") return "";
  return unit.trim();
}

/** Validate a slider definition and push any problems. */
export function checkSlider(findings: Finding[], prefix: string, q: QuantitySlider): void {
  if (!(q.min < q.max)) {
    findings.push({ level: "problem", field: `${prefix}.min`, message: `“${q.name}” needs a minimum less than its maximum.` });
  }
  if (!(q.step > 0)) {
    findings.push({ level: "problem", field: `${prefix}.step`, message: `“${q.name}” needs a step greater than zero.` });
  } else if (q.min < q.max && q.step > q.max - q.min) {
    findings.push({ level: "problem", field: `${prefix}.step`, message: `“${q.name}” step (${q.step}) is larger than its range (${q.max - q.min}).` });
  }
  if (q.min < q.max && (q.start < q.min || q.start > q.max)) {
    findings.push({ level: "problem", field: `${prefix}.start`, message: `“${q.name}” start value (${q.start}) must be between ${q.min} and ${q.max}.` });
  }
}

/** Validate preset objects against declared input sliders. */
export function checkPresets(
  findings: Finding[],
  presets: readonly WidgetPreset[] | undefined,
  sliders: readonly QuantitySlider[],
): void {
  if (!presets) return;
  const byId = new Map(sliders.map((s) => [s.id, s]));
  presets.forEach((preset, i) => {
    const keys = Object.keys(preset.values);
    if (keys.length === 0) {
      findings.push({ level: "problem", field: `settings.presets.${i}.values`, message: `Preset “${preset.label}” does not set any values.` });
    }
    for (const [k, v] of Object.entries(preset.values)) {
      const q = byId.get(k);
      if (!q) {
        findings.push({ level: "problem", field: `settings.presets.${i}.values.${k}`, message: `Preset “${preset.label}” refers to unknown quantity “${k}”.` });
      } else if (v < q.min || v > q.max) {
        findings.push({
          level: "problem",
          field: `settings.presets.${i}.values.${k}`,
          message: `Preset “${preset.label}” sets “${q.name}” to ${v}, outside [${q.min}, ${q.max}].`,
        });
      }
    }
  });
}

/** Check whether a numeric prediction value matches a computed answer within tolerance. */
export function valuesMatch(a: number, b: number, sigFigs = 3): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))) return true;
  // Allow rounding to the displayed significant figures (or 1e-2 absolute for small values near 0).
  const scale = Math.max(Math.abs(b), 1e-12);
  const relTol = Math.max(1e-6, 0.55 * 10 ** -(Math.max(2, sigFigs) - 1));
  return Math.abs(a - b) / scale <= relTol;
}

/** Shared validation for the optional predict-first gate against a computed numeric answer. */
export function checkNumericPrediction(
  findings: Finding[],
  predict: WidgetPrediction | undefined,
  computed: number | null,
  label: string,
  sigFigs = 3,
): void {
  if (!predict) return;
  const seen = new Set<string>();
  predict.choices.forEach((choice, i) => {
    const key = String(choice.value);
    if (seen.has(key)) {
      findings.push({ level: "problem", field: `predict.choices.${i}.value`, message: `Two prediction choices share the value “${key}”.` });
    } else {
      seen.add(key);
    }
  });

  if (computed === null || !Number.isFinite(computed)) {
    findings.push({ level: "problem", field: "predict", message: `Cannot compute the ${label} for the prediction from these settings.` });
    return;
  }

  const matchIndex = predict.choices.findIndex(
    (choice) => typeof choice.value === "number" && valuesMatch(choice.value, computed, sigFigs),
  );
  if (matchIndex === -1) {
    findings.push({
      level: "problem",
      field: "predict.choices",
      message: `No prediction choice matches the computed ${label} (${Number(computed.toPrecision(sigFigs))}). The widget answers predict from its starting values: ask about that value and give it as a choice, set predictTarget, or leave predict out.`,
    });
  }
}

/** Generate a bounded list of sample combinations across slider ranges for finite/bounds checks. */
export function sampleSliderSpace(sliders: readonly QuantitySlider[], maxSamples = 256): Record<string, number>[] {
  if (sliders.length === 0) return [{}];
  const starts: Record<string, number> = {};
  for (const s of sliders) starts[s.id] = s.start;

  const points = sliders.map((s) => {
    const mid = (s.min + s.max) / 2;
    const vals = [s.min, mid, s.max];
    return [...new Set(vals.map((v) => Number(v.toPrecision(10))))];
  });

  const out: Record<string, number>[] = [starts];
  const totalCombos = points.reduce((acc, list) => acc * list.length, 1);

  if (totalCombos <= maxSamples) {
    const build = (index: number, current: Record<string, number>) => {
      if (index === sliders.length) {
        out.push({ ...current });
        return;
      }
      const slider = sliders[index];
      for (const value of points[index]) {
        current[slider.id] = value;
        build(index + 1, current);
      }
    };
    build(0, {});
    return out;
  }

  // Too many dimensions for full grid: check min/max corners (deterministic subset) and one-at-a-time sweeps.
  for (const slider of sliders) {
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const value = slider.min + ((slider.max - slider.min) * i) / steps;
      out.push({ ...starts, [slider.id]: Number(value.toPrecision(10)) });
    }
  }
  const bitCount = Math.min(sliders.length, 7);
  for (let mask = 0; mask < 1 << bitCount; mask++) {
    const combo = { ...starts };
    for (let i = 0; i < bitCount; i++) {
      combo[sliders[i].id] = mask & (1 << i) ? sliders[i].max : sliders[i].min;
    }
    out.push(combo);
  }
  return out;
}

/** Find the choice index matching a computed numeric answer (or -1 if none). */
export function findMatchingChoiceIndex(
  choices: readonly { value: number | string; reply: string }[],
  computed: number,
  sigFigs = 3,
): number {
  return choices.findIndex((c) => typeof c.value === "number" && valuesMatch(c.value, computed, sigFigs));
}
