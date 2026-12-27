import { z } from "zod";
import { formatValue, formatWithUnit } from "../../../calc";
import type { Finding } from "../../../content/findings";
import { text } from "../shared";
import {
  checkNumericPrediction,
  colorRoleSchema,
  displayUnit,
  finiteNumber,
  unitSchema,
  varIdSchema,
  widgetTitleSchema,
  type WidgetPrediction,
} from "./shared";

const polarVectorSchema = z.strictObject({
  id: varIdSchema,
  label: text(40),
  colorRole: colorRoleSchema.optional(),
  magnitude: z.number().finite().positive(),
  angleDeg: finiteNumber,
});

const cartesianVectorSchema = z.strictObject({
  id: varIdSchema,
  label: text(40),
  colorRole: colorRoleSchema.optional(),
  x: finiteNumber,
  y: finiteNumber,
});

export const vectorSchema = z.union([polarVectorSchema, cartesianVectorSchema]);
export type VectorSpec = z.infer<typeof vectorSchema>;

export const vectorPredictTargetSchema = z.enum([
  "resultant-magnitude",
  "resultant-angle",
  "x-component",
  "y-component",
]);
export type VectorPredictTarget = z.infer<typeof vectorPredictTargetSchema>;

export const vectorSettingsSchema = z.strictObject({
  title: widgetTitleSchema,
  task: z.enum(["add", "resolve"]),
  scale: z.strictObject({
    maxMagnitude: z.number().finite().positive(),
    unit: unitSchema,
    tickStep: z.number().finite().positive().optional(),
  }),
  vectors: z.array(vectorSchema).min(1).max(4),
  /** Rotate resolution axes anticlockwise from horizontal (degrees). */
  axisAngleDeg: finiteNumber.optional(),
  axisLabels: z.strictObject({ x: text(40), y: text(40) }).optional(),
  predictTarget: vectorPredictTargetSchema.optional(),
});

export type VectorSettings = z.infer<typeof vectorSettingsSchema>;
type VectorBlock = {
  id?: string;
  kind: "interactive";
  widget: "vector-board";
  settings: VectorSettings;
  caption: string;
  predict?: WidgetPrediction;
};

export type VectorXY = {
  id: string;
  label: string;
  colorRole: "cyan" | "indigo" | "coral";
  x: number;
  y: number;
};

const DEG = Math.PI / 180;

function cleanZero(n: number): number {
  const r = Number(n.toPrecision(10));
  return Math.abs(r) < 1e-10 ? 0 : r;
}

/** Normalise any angle to [0, 360). */
export function normalizeAngle(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return mod === 360 ? 0 : cleanZero(mod);
}

/** Convert authored vector spec (polar or cartesian) to internal Cartesian state. */
export function toVectorXY(spec: VectorSpec, index = 0): VectorXY {
  const defaultRole: "cyan" | "indigo" | "coral" = index === 0 ? "coral" : index === 1 ? "cyan" : "indigo";
  const colorRole = spec.colorRole ?? defaultRole;
  if ("x" in spec) {
    return { id: spec.id, label: spec.label, colorRole, x: cleanZero(spec.x), y: cleanZero(spec.y) };
  }
  const rad = spec.angleDeg * DEG;
  return {
    id: spec.id,
    label: spec.label,
    colorRole,
    x: cleanZero(spec.magnitude * Math.cos(rad)),
    y: cleanZero(spec.magnitude * Math.sin(rad)),
  };
}

export function vectorMagnitude(v: Pick<VectorXY, "x" | "y">): number {
  return cleanZero(Math.hypot(v.x, v.y));
}

export function vectorAngleDeg(v: Pick<VectorXY, "x" | "y">): number {
  if (Math.hypot(v.x, v.y) < 1e-10) return 0;
  return normalizeAngle(Math.atan2(v.y, v.x) / DEG);
}

/** Project a vector onto axes rotated by `axisAngleDeg`. */
export function resolveOntoAxes(v: Pick<VectorXY, "x" | "y">, axisAngleDeg = 0): { parallel: number; perpendicular: number } {
  const rad = axisAngleDeg * DEG;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    parallel: cleanZero(v.x * c + v.y * s),
    perpendicular: cleanZero(-v.x * s + v.y * c),
  };
}

/** Compute the tip-to-tail resultant of a list of vectors. */
export function vectorResultant(vectors: readonly Pick<VectorXY, "x" | "y">[]): {
  x: number;
  y: number;
  magnitude: number;
  angleDeg: number;
} {
  let x = 0;
  let y = 0;
  for (const v of vectors) {
    x += v.x;
    y += v.y;
  }
  x = cleanZero(x);
  y = cleanZero(y);
  return { x, y, magnitude: vectorMagnitude({ x, y }), angleDeg: vectorAngleDeg({ x, y }) };
}

export function vectorPredictionAnswer(settings: VectorSettings): { target: VectorPredictTarget; value: number } | null {
  const vectors = settings.vectors.map((v, i) => toVectorXY(v, i));
  const target: VectorPredictTarget =
    settings.predictTarget ?? (settings.task === "add" ? "resultant-magnitude" : "x-component");
  const axisAngle = settings.axisAngleDeg ?? 0;

  if (settings.task === "add") {
    const r = vectorResultant(vectors);
    const proj = resolveOntoAxes(r, axisAngle);
    if (target === "resultant-magnitude") return { target, value: r.magnitude };
    if (target === "resultant-angle") return { target, value: r.angleDeg };
    if (target === "x-component") return { target, value: proj.parallel };
    return { target, value: proj.perpendicular };
  }

  const first = vectors[0];
  if (!first) return null;
  const proj = resolveOntoAxes(first, axisAngle);
  if (target === "resultant-magnitude") return { target, value: vectorMagnitude(first) };
  if (target === "resultant-angle") return { target, value: vectorAngleDeg(first) };
  if (target === "x-component") return { target, value: proj.parallel };
  return { target, value: proj.perpendicular };
}

export function checkVectorBlock(block: VectorBlock): Finding[] {
  const findings: Finding[] = [];
  const { settings } = block;
  const maxMag = settings.scale.maxMagnitude;

  if (settings.task === "add" && settings.vectors.length < 2) {
    findings.push({ level: "problem", field: "settings.vectors", message: "An “add” vector board needs at least two vectors." });
  }
  if (settings.task === "resolve" && settings.vectors.length > 1) {
    findings.push({ level: "warning", field: "settings.vectors", message: "A “resolve” board highlights the first vector; extra vectors are secondary." });
  }

  const seenIds = new Set<string>();
  const resolved: VectorXY[] = [];
  settings.vectors.forEach((v, i) => {
    if (seenIds.has(v.id)) {
      findings.push({ level: "problem", field: `settings.vectors.${i}.id`, message: `Vector ID “${v.id}” is used more than once.` });
    }
    seenIds.add(v.id);
    const xy = toVectorXY(v, i);
    resolved.push(xy);
    const mag = vectorMagnitude(xy);
    if (mag === 0) {
      findings.push({ level: "problem", field: `settings.vectors.${i}`, message: `Vector “${v.label}” has zero magnitude.` });
    } else if (mag > maxMag + 1e-9) {
      findings.push({
        level: "problem",
        field: `settings.vectors.${i}`,
        message: `Vector “${v.label}” magnitude (${formatValue(mag)}) exceeds the board scale (${maxMag}).`,
      });
    }
  });

  if (settings.task === "add" && resolved.length >= 2) {
    const r = vectorResultant(resolved);
    if (Math.abs(r.x) > maxMag + 1e-9 || Math.abs(r.y) > maxMag + 1e-9) {
      findings.push({
        level: "problem",
        field: "settings.scale.maxMagnitude",
        message: `The tip-to-tail resultant (${formatValue(r.x)}, ${formatValue(r.y)}) goes outside the board scale ±${maxMag}. Increase maxMagnitude.`,
      });
    }
  }

  if (block.predict) {
    const answer = vectorPredictionAnswer(settings);
    checkNumericPrediction(findings, block.predict, answer?.value ?? null, answer?.target ?? "value", 3);
  }

  return findings;
}

export function vectorTextEquivalent(block: VectorBlock): string {
  const { settings } = block;
  const unit = displayUnit(settings.scale.unit);
  const vectors = settings.vectors.map((v, i) => toVectorXY(v, i));
  const axisAngle = settings.axisAngleDeg ?? 0;
  const xLabel = settings.axisLabels?.x ?? "x";
  const yLabel = settings.axisLabels?.y ?? "y";

  const lines = vectors.map((v) => {
    const mag = formatWithUnit(vectorMagnitude(v), unit);
    const ang = `${formatValue(vectorAngleDeg(v), { maxDecimals: 1 })}°`;
    const p = resolveOntoAxes(v, axisAngle);
    return `${v.label}: ${mag} at ${ang} (${xLabel}: ${formatWithUnit(p.parallel, unit)}, ${yLabel}: ${formatWithUnit(p.perpendicular, unit)})`;
  });

  const parts = [
    `${settings.title ?? "Vector board"} (${settings.task === "add" ? "tip-to-tail addition" : "resolution into components"}).`,
    `Vectors: ${lines.join("; ")}.`,
  ];

  if (settings.task === "add") {
    const r = vectorResultant(vectors);
    parts.push(
      `Resultant: ${formatWithUnit(r.magnitude, unit)} at ${formatValue(r.angleDeg, { maxDecimals: 1 })}° (x: ${formatWithUnit(r.x, unit)}, y: ${formatWithUnit(r.y, unit)}).`,
    );
  } else if (axisAngle !== 0) {
    parts.push(`Axes rotated by ${formatValue(axisAngle, { maxDecimals: 1 })}°.`);
  }

  parts.push(`Caption: ${block.caption}`);
  return parts.join(" ");
}
