import { z } from "zod";
import { formatValue, formatWithUnit, parseExpression } from "../../../calc";
import type { Finding } from "../../../content/findings";
import { text } from "../shared";
import {
  angleModeSchema,
  checkNumericPrediction,
  checkPresets,
  checkSlider,
  colorRoleSchema,
  displayUnit,
  finiteNumber,
  presetSchema,
  quantitySliderSchema,
  sampleSliderSpace,
  unitSchema,
  varIdSchema,
  widgetTitleSchema,
  type WidgetPrediction,
} from "./shared";

const axisSchema = z.strictObject({
  label: text(60),
  unit: unitSchema,
  min: finiteNumber,
  max: finiteNumber,
  tickStep: z.number().finite().positive(),
});

const curveSchema = z.strictObject({
  id: varIdSchema,
  label: text(60),
  expression: text(240),
  colorRole: colorRoleSchema.optional(),
  style: z.enum(["solid", "dashed"]).optional(),
  /** Optional parameter expressions limiting the plotted x range inside the axes. */
  xMin: text(120).optional(),
  xMax: text(120).optional(),
});

const readoutsSchema = z.strictObject({
  gradient: z
    .strictObject({
      at: text(120),
      label: text(60).optional(),
      unit: unitSchema.optional(),
    })
    .optional(),
  area: z
    .strictObject({
      from: text(120),
      to: text(120),
      label: text(60).optional(),
      unit: unitSchema.optional(),
      showTotal: z.boolean().optional(),
      totalLabel: text(60).optional(),
    })
    .optional(),
  intercepts: z.boolean().optional(),
});

export const predictTargetSchema = z.enum(["area", "totalArea", "gradient", "yIntercept", "xIntercept"]);
export type GraphPredictTarget = z.infer<typeof predictTargetSchema>;

export const graphSettingsSchema = z.strictObject({
  title: widgetTitleSchema,
  axes: z.strictObject({ x: axisSchema, y: axisSchema }),
  angleMode: angleModeSchema.optional(),
  curves: z.array(curveSchema).min(1).max(2),
  parameters: z.array(quantitySliderSchema).max(6),
  readouts: readoutsSchema.optional(),
  allowCompare: z.boolean().optional(),
  rescaleRule: z.enum(["fixed", "fit"]).optional(),
  presets: z.array(presetSchema).max(6).optional(),
  predictTarget: predictTargetSchema.optional(),
  tablePoints: z.number().int().min(2).max(25).optional(),
});

export type GraphSettings = z.infer<typeof graphSettingsSchema>;
export type GraphCurve = z.infer<typeof curveSchema>;
type GraphBlock = {
  id?: string;
  kind: "interactive";
  widget: "graph-explorer";
  settings: GraphSettings;
  caption: string;
  predict?: WidgetPrediction;
};

export function graphInitialValues(settings: GraphSettings): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of settings.parameters) out[p.id] = p.start;
  return out;
}

/** Resolve a curve's `[xMin, xMax]` domain for the given parameters. */
export function resolveCurveDomain(
  settings: GraphSettings,
  curve: GraphCurve,
  params: Readonly<Record<string, number>>,
): { from: number; to: number } | null {
  const angleMode = settings.angleMode ?? "deg";
  let from = settings.axes.x.min;
  let to = settings.axes.x.max;
  if (curve.xMin !== undefined) {
    const parsed = parseExpression(curve.xMin, { angleMode, allowVariables: true, allowConstants: true });
    if (!parsed.ok) return null;
    const res = parsed.expr.eval(params);
    if (!res.ok) return null;
    from = res.value;
  }
  if (curve.xMax !== undefined) {
    const parsed = parseExpression(curve.xMax, { angleMode, allowVariables: true, allowConstants: true });
    if (!parsed.ok) return null;
    const res = parsed.expr.eval(params);
    if (!res.ok) return null;
    to = res.value;
  }
  if (!Number.isFinite(from) || !Number.isFinite(to) || !(from < to)) return null;
  return { from, to };
}

function evalParamExpr(
  expr: string,
  params: Readonly<Record<string, number>>,
  angleMode: "deg" | "rad",
): number | null {
  const parsed = parseExpression(expr, { angleMode, allowVariables: true, allowConstants: true });
  if (!parsed.ok) return null;
  const res = parsed.expr.eval(params);
  return res.ok ? res.value : null;
}

export type Point2D = { x: number; y: number };

/** Sample points along a curve for plotting. */
export function sampleCurve(
  settings: GraphSettings,
  curve: GraphCurve,
  params: Readonly<Record<string, number>>,
  count = 120,
): Point2D[] {
  const domain = resolveCurveDomain(settings, curve, params);
  if (!domain) return [];
  const parsed = parseExpression(curve.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) return [];
  const pts: Point2D[] = [];
  const steps = Math.max(2, count);
  for (let i = 0; i <= steps; i++) {
    const x = domain.from + ((domain.to - domain.from) * i) / steps;
    const res = parsed.expr.eval({ ...params, x });
    if (res.ok) pts.push({ x, y: res.value });
  }
  return pts;
}

/** Central finite-difference gradient dy/dx at `x`. */
export function computeGradientAt(
  settings: GraphSettings,
  curve: GraphCurve,
  params: Readonly<Record<string, number>>,
  x: number,
): number | null {
  const parsed = parseExpression(curve.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) return null;
  const span = Math.max(1e-5, (settings.axes.x.max - settings.axes.x.min) * 1e-4);
  const f = (t: number) => parsed.expr.eval({ ...params, x: t });
  const a = f(x - span);
  const b = f(x + span);
  if (a.ok && b.ok) return cleanFloat((b.value - a.value) / (2 * span));
  // One-sided fallback at endpoints.
  const c = f(x);
  if (c.ok && b.ok) return cleanFloat((b.value - c.value) / span);
  if (c.ok && a.ok) return cleanFloat((c.value - a.value) / span);
  return null;
}

export type AreaRegion = { from: number; to: number; area: number };

/**
 * Compute signed area, total (unsigned) area, and split regions between
 * `from` and `to` using composite Simpson's rule with sign-change splitting.
 */
export function computeAreaBetween(
  settings: GraphSettings,
  curve: GraphCurve,
  params: Readonly<Record<string, number>>,
  from: number,
  to: number,
): { signed: number; total: number; regions: AreaRegion[]; zeroCrossings: number[] } | null {
  if (!(from < to)) return null;
  const parsed = parseExpression(curve.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) return null;
  const f = (x: number): number | null => {
    const res = parsed.expr.eval({ ...params, x });
    return res.ok ? res.value : null;
  };

  // Detect zero crossings along a dense grid and refine with bisection.
  const grid = 200;
  const zeroCrossings: number[] = [];
  let prevX = from;
  let prevY = f(prevX);
  if (prevY === null) return null;

  for (let i = 1; i <= grid; i++) {
    const x = from + ((to - from) * i) / grid;
    const y = f(x);
    if (y === null) return null;
    if (Math.abs(y) < 1e-12) {
      if (i < grid) {
        const z = cleanFloat(x);
        if (!zeroCrossings.some((r) => Math.abs(r - z) < 1e-6)) zeroCrossings.push(z);
      }
    } else if (Math.abs(prevY) >= 1e-12 && prevY * y < 0) {
      let lo = prevX;
      let hi = x;
      let fLo = prevY;
      for (let iter = 0; iter < 40; iter++) {
        const mid = (lo + hi) / 2;
        const fMid = f(mid);
        if (fMid === null) break;
        if (Math.abs(fMid) < 1e-12) {
          lo = hi = mid;
          break;
        }
        if (fLo * fMid < 0) hi = mid;
        else {
          lo = mid;
          fLo = fMid;
        }
      }
      const z = cleanFloat((lo + hi) / 2);
      if (!zeroCrossings.some((r) => Math.abs(r - z) < 1e-6)) zeroCrossings.push(z);
    }
    prevX = x;
    prevY = y;
  }

  const breaks = [from, ...zeroCrossings, to];
  const regions: AreaRegion[] = [];
  let signed = 0;
  let total = 0;

  for (let s = 0; s < breaks.length - 1; s++) {
    const a = breaks[s];
    const b = breaks[s + 1];
    if (b - a < 1e-12) continue;
    // Composite Simpson's rule with 40 sub-intervals per region.
    const n = 40;
    const h = (b - a) / n;
    const fa = f(a);
    const fb = f(b);
    if (fa === null || fb === null) return null;
    let sum = fa + fb;
    for (let i = 1; i < n; i++) {
      const fy = f(a + i * h);
      if (fy === null) return null;
      sum += (i % 2 === 0 ? 2 : 4) * fy;
    }
    const area = cleanFloat((sum * h) / 3);
    regions.push({ from: a, to: b, area });
    signed += area;
    total += Math.abs(area);
  }

  return { signed: cleanFloat(signed), total: cleanFloat(total), regions, zeroCrossings };
}

/** Find y-intercept (at x=0 if inside domain) and x-intercepts inside the plotted domain. */
export function computeIntercepts(
  settings: GraphSettings,
  curve: GraphCurve,
  params: Readonly<Record<string, number>>,
): { yIntercept: number | null; xIntercepts: number[] } {
  const domain = resolveCurveDomain(settings, curve, params);
  if (!domain) return { yIntercept: null, xIntercepts: [] };
  const parsed = parseExpression(curve.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) return { yIntercept: null, xIntercepts: [] };
  const f = (x: number): number | null => {
    const res = parsed.expr.eval({ ...params, x });
    return res.ok ? res.value : null;
  };
  const yIntercept = domain.from <= 0 && domain.to >= 0 ? cleanMaybe(f(0)) : null;

  const xIntercepts: number[] = [];
  const grid = 200;
  let prevX = domain.from;
  let prevY = f(prevX);
  for (let i = 1; i <= grid; i++) {
    const x = domain.from + ((domain.to - domain.from) * i) / grid;
    const y = f(x);
    if (prevY !== null && y !== null) {
      if (Math.abs(prevY) < 1e-10) {
        if (!xIntercepts.some((r) => Math.abs(r - prevX) < 1e-4)) xIntercepts.push(cleanFloat(prevX));
      } else if (prevY * y < 0) {
        let lo = prevX;
        let hi = x;
        let fLo = prevY;
        for (let iter = 0; iter < 40; iter++) {
          const mid = (lo + hi) / 2;
          const fMid = f(mid);
          if (fMid === null) break;
          if (fLo * fMid <= 0) hi = mid;
          else {
            lo = mid;
            fLo = fMid;
          }
        }
        const root = cleanFloat((lo + hi) / 2);
        if (!xIntercepts.some((r) => Math.abs(r - root) < 1e-4)) xIntercepts.push(root);
      }
    }
    prevX = x;
    prevY = y;
  }
  if (prevY !== null && Math.abs(prevY) < 1e-10 && !xIntercepts.some((r) => Math.abs(r - prevX) < 1e-4)) {
    xIntercepts.push(cleanFloat(prevX));
  }
  return { yIntercept, xIntercepts };
}

function cleanFloat(n: number): number {
  const rounded = Number(n.toPrecision(10));
  return rounded === 0 ? 0 : rounded;
}
function cleanMaybe(n: number | null): number | null {
  return n === null || !Number.isFinite(n) ? null : cleanFloat(n);
}

/** Effective y-axis range, rescaling automatically when `rescaleRule === "fit"`. */
export function effectiveYRange(
  settings: GraphSettings,
  params: Readonly<Record<string, number>>,
  compareParams?: Readonly<Record<string, number>> | null,
): { min: number; max: number; tickStep: number } {
  const base = settings.axes.y;
  if (settings.rescaleRule !== "fit") return { min: base.min, max: base.max, tickStep: base.tickStep };

  let lo = Infinity;
  let hi = -Infinity;
  const sets = compareParams ? [params, compareParams] : [params];
  for (const p of sets) {
    for (const curve of settings.curves) {
      for (const pt of sampleCurve(settings, curve, p, 80)) {
        if (pt.y < lo) lo = pt.y;
        if (pt.y > hi) hi = pt.y;
      }
    }
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: base.min, max: base.max, tickStep: base.tickStep };
  if (lo > 0 && base.min === 0) lo = 0;
  if (hi < 0 && base.max === 0) hi = 0;
  const span = Math.max(hi - lo, Math.abs(hi) * 0.2, 1);
  const pad = span * 0.12;
  const min = Math.floor((lo - pad) / base.tickStep) * base.tickStep;
  const max = Math.ceil((hi + pad) / base.tickStep) * base.tickStep;
  const rawStep = (max - min) / 5;
  const tickStep = niceStep(rawStep);
  return { min, max, tickStep };
}

function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const exp = Math.floor(Math.log10(raw));
  const frac = raw / 10 ** exp;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
  return nice * 10 ** exp;
}

/** Values of all enabled readouts for the first curve. */
export type ComputedReadouts = {
  gradient: { at: number; value: number } | null;
  area: { from: number; to: number; signed: number; total: number; regions: AreaRegion[]; zeroCrossings: number[] } | null;
  intercepts: { yIntercept: number | null; xIntercepts: number[] } | null;
};

export function computeReadouts(
  settings: GraphSettings,
  params: Readonly<Record<string, number>>,
  curveIndex = 0,
): ComputedReadouts {
  const curve = settings.curves[curveIndex] ?? settings.curves[0];
  const angleMode = settings.angleMode ?? "deg";
  const r = settings.readouts;

  let gradient: ComputedReadouts["gradient"] = null;
  if (r?.gradient && curve) {
    const at = evalParamExpr(r.gradient.at, params, angleMode);
    if (at !== null) {
      const value = computeGradientAt(settings, curve, params, at);
      if (value !== null) gradient = { at, value };
    }
  }

  let area: ComputedReadouts["area"] = null;
  if (r?.area && curve) {
    const from = evalParamExpr(r.area.from, params, angleMode);
    const to = evalParamExpr(r.area.to, params, angleMode);
    if (from !== null && to !== null && from < to) {
      const res = computeAreaBetween(settings, curve, params, from, to);
      if (res) area = { from, to, ...res };
    }
  }

  const intercepts = r?.intercepts && curve ? computeIntercepts(settings, curve, params) : null;
  return { gradient, area, intercepts };
}

/** Server-computed prediction answer for the first curve. */
export function graphPredictionAnswer(settings: GraphSettings): { target: GraphPredictTarget; value: number } | null {
  const target: GraphPredictTarget =
    settings.predictTarget ??
    (settings.readouts?.area ? "area" : settings.readouts?.gradient ? "gradient" : "yIntercept");
  const ro = computeReadouts(settings, graphInitialValues(settings), 0);
  switch (target) {
    case "area":
      return ro.area ? { target, value: ro.area.signed } : null;
    case "totalArea":
      return ro.area ? { target, value: ro.area.total } : null;
    case "gradient":
      return ro.gradient ? { target, value: ro.gradient.value } : null;
    case "yIntercept": {
      const c = settings.curves[0];
      const v = c ? computeIntercepts(settings, c, graphInitialValues(settings)).yIntercept : null;
      return v !== null ? { target, value: v } : null;
    }
    case "xIntercept": {
      const c = settings.curves[0];
      const list = c ? computeIntercepts(settings, c, graphInitialValues(settings)).xIntercepts : [];
      return list.length > 0 ? { target, value: list[0] } : null;
    }
  }
}

/** Evenly spaced rows for the accessible values table. */
export function graphTableRows(
  settings: GraphSettings,
  params: Readonly<Record<string, number>>,
): { x: number; values: (number | null)[] }[] {
  const { min, max } = settings.axes.x;
  const rows = settings.tablePoints ?? 7;
  const angleMode = settings.angleMode ?? "deg";
  const compiled = settings.curves.map((curve) => ({
    curve,
    domain: resolveCurveDomain(settings, curve, params),
    parsed: parseExpression(curve.expression, { angleMode, allowVariables: true, allowConstants: true }),
  }));

  const out: { x: number; values: (number | null)[] }[] = [];
  for (let i = 0; i < rows; i++) {
    const x = cleanFloat(min + ((max - min) * i) / (rows - 1));
    const values = compiled.map(({ domain, parsed }) => {
      if (!domain || x < domain.from - 1e-9 || x > domain.to + 1e-9 || !parsed.ok) return null;
      const res = parsed.expr.eval({ ...params, x });
      return res.ok ? res.value : null;
    });
    out.push({ x, values });
  }
  return out;
}

export function checkGraphBlock(block: GraphBlock): Finding[] {
  const findings: Finding[] = [];
  const { settings } = block;
  const angleMode = settings.angleMode ?? "deg";

  // 1. Axes checks.
  if (!(settings.axes.x.min < settings.axes.x.max)) {
    findings.push({ level: "problem", field: "settings.axes.x.min", message: "The x-axis minimum must be less than its maximum." });
  }
  if (!(settings.axes.y.min < settings.axes.y.max)) {
    findings.push({ level: "problem", field: "settings.axes.y.min", message: "The y-axis minimum must be less than its maximum." });
  }

  // 2. Parameter checks.
  const paramIds = new Set<string>();
  settings.parameters.forEach((p, i) => {
    if (p.id === "x") {
      findings.push({ level: "problem", field: `settings.parameters.${i}.id`, message: "Parameter ID cannot be “x”, which is reserved for the horizontal axis." });
    }
    if (paramIds.has(p.id)) {
      findings.push({ level: "problem", field: `settings.parameters.${i}.id`, message: `Parameter ID “${p.id}” is declared more than once.` });
    } else {
      paramIds.add(p.id);
    }
    checkSlider(findings, `settings.parameters.${i}`, p);
  });

  // 3. Curves parse, reference only x/params/constants, stay finite and inside axes (if fixed).
  const curveIds = new Set<string>();
  const combos = sampleSliderSpace(settings.parameters, 128);
  settings.curves.forEach((curve, i) => {
    if (curveIds.has(curve.id)) {
      findings.push({ level: "problem", field: `settings.curves.${i}.id`, message: `Curve ID “${curve.id}” is declared more than once.` });
    }
    curveIds.add(curve.id);

    const parsed = parseExpression(curve.expression, { angleMode, allowVariables: true, allowConstants: true });
    if (!parsed.ok) {
      findings.push({ level: "problem", field: `settings.curves.${i}.expression`, message: `Curve “${curve.label}” can’t be parsed: ${parsed.error}` });
      return;
    }
    for (const v of parsed.expr.variables) {
      if (v !== "x" && !paramIds.has(v)) {
        findings.push({ level: "problem", field: `settings.curves.${i}.expression`, message: `Curve “${curve.label}” uses unknown variable “${v}”.` });
      }
    }

    for (const limit of ["xMin", "xMax"] as const) {
      const expr = curve[limit];
      if (!expr) continue;
      const lp = parseExpression(expr, { angleMode, allowVariables: true, allowConstants: true });
      if (!lp.ok) {
        findings.push({ level: "problem", field: `settings.curves.${i}.${limit}`, message: `Curve ${limit} can’t be parsed: ${lp.error}` });
      } else {
        for (const v of lp.expr.variables) {
          if (!paramIds.has(v)) {
            findings.push({ level: "problem", field: `settings.curves.${i}.${limit}`, message: `Curve ${limit} uses unknown parameter “${v}”.` });
          }
        }
      }
    }

    // Validate finite values and axis bounds across sampled parameter combinations.
    const yMargin = (settings.axes.y.max - settings.axes.y.min) * 1e-6;
    let finiteProblem = false;
    let boundsProblem = false;
    for (const params of combos) {
      const domain = resolveCurveDomain(settings, curve, params);
      if (!domain) {
        findings.push({ level: "problem", field: `settings.curves.${i}.xMin`, message: `Curve “${curve.label}” has an invalid x domain for some slider values.` });
        break;
      }
      if (domain.from < settings.axes.x.min - 1e-9 || domain.to > settings.axes.x.max + 1e-9) {
        findings.push({ level: "problem", field: `settings.curves.${i}.xMax`, message: `Curve “${curve.label}” domain [${formatValue(domain.from)}, ${formatValue(domain.to)}] extends outside the x-axis.` });
        break;
      }
      const xs: number[] = [];
      const steps = 120;
      for (let s = 0; s <= steps; s++) {
        xs.push(domain.from + ((domain.to - domain.from) * s) / steps);
      }
      for (let intX = Math.ceil(domain.from); intX <= Math.floor(domain.to); intX++) {
        xs.push(intX);
      }
      for (const x of xs) {
        const res = parsed.expr.eval({ ...params, x });
        if (!res.ok) {
          if (!finiteProblem) {
            finiteProblem = true;
            findings.push({
              level: "problem",
              field: `settings.curves.${i}.expression`,
              message: `Curve “${curve.label}” is not finite at x = ${formatValue(x)}.`,
            });
          }
          break;
        }
        if (
          settings.rescaleRule !== "fit" &&
          !boundsProblem &&
          (res.value < settings.axes.y.min - yMargin || res.value > settings.axes.y.max + yMargin)
        ) {
          boundsProblem = true;
          findings.push({
            level: "problem",
            field: `settings.curves.${i}.expression`,
            message: `Curve “${curve.label}” reaches y = ${formatValue(res.value)} at x = ${formatValue(x)}, outside the y-axis [${settings.axes.y.min}, ${settings.axes.y.max}]. Widen the axis or set rescaleRule to "fit".`,
          });
        }
      }
      if (finiteProblem && boundsProblem) break;
    }
  });

  // 4. Readouts parse cleanly.
  const checkParamExpr = (field: string, expr: string) => {
    const lp = parseExpression(expr, { angleMode, allowVariables: true, allowConstants: true });
    if (!lp.ok) {
      findings.push({ level: "problem", field, message: `Expression can’t be parsed: ${lp.error}` });
      return null;
    }
    for (const v of lp.expr.variables) {
      if (!paramIds.has(v)) findings.push({ level: "problem", field, message: `Unknown parameter “${v}”.` });
    }
    return lp.expr;
  };
  if (settings.readouts?.gradient) {
    const g = checkParamExpr("settings.readouts.gradient.at", settings.readouts.gradient.at);
    const atVal = g?.eval(graphInitialValues(settings));
    if (atVal && atVal.ok && (atVal.value < settings.axes.x.min || atVal.value > settings.axes.x.max)) {
      findings.push({ level: "problem", field: "settings.readouts.gradient.at", message: `Gradient point (${atVal.value}) is outside the x-axis.` });
    }
  }
  if (settings.readouts?.area) {
    const fExpr = checkParamExpr("settings.readouts.area.from", settings.readouts.area.from);
    const tExpr = checkParamExpr("settings.readouts.area.to", settings.readouts.area.to);
    const fVal = fExpr?.eval(graphInitialValues(settings));
    const tVal = tExpr?.eval(graphInitialValues(settings));
    if (fVal?.ok && tVal?.ok && !(fVal.value < tVal.value)) {
      findings.push({ level: "problem", field: "settings.readouts.area.to", message: `Area upper limit (${tVal.value}) must be greater than lower limit (${fVal.value}).` });
    }
  }

  // 5. Presets.
  checkPresets(findings, settings.presets, settings.parameters);

  // 6. Predict-first computed answer.
  if (block.predict) {
    const answer = graphPredictionAnswer(settings);
    checkNumericPrediction(findings, block.predict, answer?.value ?? null, answer?.target ?? "readout", 3);
  }

  return findings;
}

export function graphTextEquivalent(block: GraphBlock): string {
  const { settings } = block;
  const starts = graphInitialValues(settings);
  const { axes, curves } = settings;
  const ro = computeReadouts(settings, starts, 0);
  const curveDesc = curves.map((c) => `${c.label}: y = ${c.expression}`).join("; ");
  const parts = [
    `${settings.title ?? "Graph explorer"}.`,
    `Axes: ${axes.x.label} (${axes.x.unit}) from ${axes.x.min} to ${axes.x.max}; ${axes.y.label} (${axes.y.unit}) from ${axes.y.min} to ${axes.y.max}.`,
    `Curves: ${curveDesc}.`,
  ];
  if (ro.gradient) {
    const gLabel = settings.readouts?.gradient?.label ?? "Gradient";
    const gUnit = displayUnit(settings.readouts?.gradient?.unit ?? "");
    parts.push(`${gLabel} at ${formatValue(ro.gradient.at)}: ${formatWithUnit(ro.gradient.value, gUnit)}.`);
  }
  if (ro.area) {
    const aLabel = settings.readouts?.area?.label ?? "Signed area";
    const aUnit = displayUnit(settings.readouts?.area?.unit ?? "");
    parts.push(`${aLabel} from ${formatValue(ro.area.from)} to ${formatValue(ro.area.to)}: ${formatWithUnit(ro.area.signed, aUnit)}.`);
    if (settings.readouts?.area?.showTotal) {
      const tLabel = settings.readouts.area.totalLabel ?? "Total area";
      parts.push(`${tLabel}: ${formatWithUnit(ro.area.total, aUnit)}.`);
    }
  }
  parts.push(`Caption: ${block.caption}`);
  return parts.join(" ");
}
