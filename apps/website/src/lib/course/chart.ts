// Motion graphs drawn from a few points, for questions that ask a student to
// read or choose a graph. Pure, so the drawing, the values table, the checks
// and the tests all use one set of sums. SI units throughout.

import { formatValue } from "./motion-graph";

export type ChartQuantity = "displacement" | "velocity" | "acceleration";

/**
 * A point the line passes through. The line is straight between two points,
 * or a smooth curve when both have a gradient. Two points at the same time
 * leave a gap, for a value that changes at once.
 */
export type ChartPoint = { t: number; y: number; gradient?: number };

export type MotionChart = {
  shows: ChartQuantity;
  points: readonly ChartPoint[];
  /** Where each axis ends, and how far apart its numbers are. Time starts at 0. */
  time: { max: number; step: number };
  values: { min: number; max: number; step: number };
  /** A tangent to the curve at one time, drawn between two others. */
  tangent?: { at: number; from: number; to: number };
};

export const CHART_NAMES: Record<ChartQuantity, { name: string; unit: string; spoken: string }> = {
  displacement: { name: "Displacement", unit: "m", spoken: "metres" },
  velocity: { name: "Velocity", unit: "m s⁻¹", spoken: "metres per second" },
  acceleration: { name: "Acceleration", unit: "m s⁻²", spoken: "metres per second squared" },
};

type Piece = { from: ChartPoint; to: ChartPoint };
const spokenValue = (n: number, unit: string) => `${formatValue(n)} ${Math.abs(n) === 1 ? unit.replace(/^(metre|second)s/, "$1") : unit}`;
const isCurve = ({ from, to }: Piece) => from.gradient !== undefined && to.gradient !== undefined;
const width = ({ from, to }: Piece) => to.t - from.t;

/** The parts between points, leaving out gaps. */
export const pieces = ({ points }: Pick<MotionChart, "points">): Piece[] =>
  points.slice(1).flatMap((to, i) => (to.t > points[i].t ? [{ from: points[i], to }] : []));

function valueIn(piece: Piece, t: number) {
  const { from, to } = piece;
  const h = width(piece);
  const x = (t - from.t) / h;
  if (!isCurve(piece)) return from.y + (to.y - from.y) * x;
  return (
    from.y * (1 + 2 * x) * (1 - x) ** 2 +
    from.gradient! * h * x * (1 - x) ** 2 +
    to.y * x * x * (3 - 2 * x) +
    to.gradient! * h * x * x * (x - 1)
  );
}

function gradientIn(piece: Piece, t: number) {
  const { from, to } = piece;
  const h = width(piece);
  if (!isCurve(piece)) return (to.y - from.y) / h;
  const x = (t - from.t) / h;
  return (
    (6 * x * (x - 1) * (from.y - to.y)) / h +
    from.gradient! * (1 - x) * (1 - 3 * x) +
    to.gradient! * x * (3 * x - 2)
  );
}

/** The value just before and just after a time. They differ only at a gap, and are empty outside the line. */
export function valuesAt(chart: MotionChart, t: number): number[] {
  const near = pieces(chart).filter((p) => t >= p.from.t && t <= p.to.t).map((p) => valueIn(p, t));
  return near.filter((v, i) => i === 0 || Math.abs(v - near[i - 1]) > 1e-9);
}

/** The gradient of the line at a time inside it. */
export function gradientAt(chart: MotionChart, t: number) {
  const piece = pieces(chart).find((p) => t >= p.from.t && t <= p.to.t);
  if (!piece) throw new RangeError("The graph has no line at that time");
  return gradientIn(piece, t);
}

/** Both ends of the drawn tangent, or null. */
export function tangentEnds(chart: MotionChart): [{ t: number; y: number }, { t: number; y: number }] | null {
  if (!chart.tangent) return null;
  const { at, from, to } = chart.tangent;
  const gradient = gradientAt(chart, at);
  const [touch] = valuesAt(chart, at);
  const end = (t: number) => ({ t, y: touch + gradient * (t - at) });
  return [end(from), end(to)];
}

export type Region = { from: number; to: number; area: number; line: { t: number; y: number }[] };

const SAMPLES = 24;

/** Points along the line, close enough together to draw curves smoothly. A gap starts a new run. */
export function runs(chart: MotionChart): { t: number; y: number }[][] {
  const out: { t: number; y: number }[][] = [];
  for (const piece of pieces(chart)) {
    const n = isCurve(piece) ? SAMPLES : 1;
    const drawn = Array.from({ length: n + 1 }, (_, i) => {
      const t = piece.from.t + (width(piece) * i) / n;
      return { t, y: valueIn(piece, t) };
    });
    const last = out.at(-1);
    const end = last?.at(-1);
    if (end && Math.abs(end.t - drawn[0].t) < 1e-9 && Math.abs(end.y - drawn[0].y) < 1e-9) last!.push(...drawn.slice(1));
    else out.push(drawn);
  }
  return out;
}

/** The areas between the line and the time axis, split wherever the line crosses it. */
export function regions(chart: MotionChart): Region[] {
  const found: Region[] = [];
  let line: { t: number; y: number }[] = [];
  const close = () => {
    const area = line.slice(1).reduce((sum, p, i) => sum + ((p.y + line[i].y) / 2) * (p.t - line[i].t), 0);
    if (Math.abs(area) > 1e-9) found.push({ from: line[0].t, to: line.at(-1)!.t, area, line });
    line = [];
  };
  for (const run of runs(chart)) {
    run.forEach((point, i) => {
      const before = run[i - 1];
      if (before && before.y * point.y < 0) {
        const t = before.t + ((point.t - before.t) * before.y) / (before.y - point.y);
        line.push({ t, y: 0 });
        close();
        line.push({ t, y: 0 });
      }
      line.push(point);
      if (before && Math.abs(point.y) < 1e-9 && i < run.length - 1) {
        close();
        line.push(point);
      }
    });
    close();
  }
  return found;
}

/** The numbers along an axis. */
export const ticks = (min: number, max: number, step: number) =>
  Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);

/** Times for the values table: every number on the axis, and wherever the line changes. */
export function tableTimes(charts: readonly MotionChart[]): number[] {
  const all = charts.flatMap((chart) => {
    const last = chart.points.at(-1)!.t;
    return [...ticks(0, chart.time.max, chart.time.step), ...chart.points.map((p) => p.t), ...(chart.tangent ? [chart.tangent.at] : [])].filter(
      (t) => t <= last + 1e-9,
    );
  });
  return [...new Set(all)].sort((a, b) => a - b);
}

/** What the line does, in values only. It never says what they mean, because that is usually the question. */
export function describeChart(chart: MotionChart): string {
  const { spoken } = CHART_NAMES[chart.shows];
  const parts = pieces(chart).map((piece) => {
    const { from, to } = piece;
    const time = `From ${formatValue(from.t)} to ${formatValue(to.t)} seconds`;
    if (isCurve(piece)) {
      const [a, b] = [Math.abs(from.gradient!), Math.abs(to.gradient!)];
      const bend = Math.abs(a - b) < 1e-9 ? "" : a < b ? " that gets steeper" : " that gets less steep";
      return `${time}, a curve from ${formatValue(from.y)} to ${formatValue(to.y)} ${spoken}${bend}.`;
    }
    if (from.y === to.y) return `${time}, level at ${spokenValue(from.y, spoken)}.`;
    return `${time}, a straight line from ${formatValue(from.y)} to ${formatValue(to.y)} ${spoken}.`;
  });
  const ends = tangentEnds(chart);
  if (ends) {
    const [a, b] = ends.map((p) => `${spokenValue(p.y, spoken)} at ${spokenValue(p.t, "seconds")}`);
    parts.push(`A dashed tangent touches the curve at ${spokenValue(chart.tangent!.at, "seconds")}. It passes through ${a} and ${b}.`);
  }
  return parts.join(" ");
}

/** What is wrong with a graph's numbers, in words a writer can act on. */
export function chartProblems(chart: MotionChart): string[] {
  const { points, time, values, tangent } = chart;
  const found: string[] = [];
  if (points.length < 2) return ["The graph needs at least two points."];
  if (points[0].t < 0 || points.some((p, i) => i > 0 && p.t < points[i - 1].t)) found.push("The graph’s points must be in time order, from 0 s or later.");
  if (!pieces(chart).length) return [...found, "The graph needs a line between two different times."];
  if (points.some((p, i) => p.gradient !== undefined && points[i - 1]?.gradient === undefined && points[i + 1]?.gradient === undefined)) {
    found.push("A curve needs a gradient at both ends.");
  }
  const axes = [
    { name: "time", min: 0, ...time },
    { name: "value", ...values },
  ];
  for (const { name, min, max, step } of axes) {
    const n = (max - min) / step;
    if (!(step > 0) || !(max > min) || Math.abs(n - Math.round(n)) > 1e-9 || n > 12) {
      found.push(`The ${name} axis must run in 1 to 12 whole steps.`);
    }
  }
  if (found.length) return found;
  if (values.min > 0 || values.max < 0) found.push("The value axis must include 0.");
  const ends = tangent && tangent.from < tangent.to && tangent.at >= points[0].t && tangent.at <= points.at(-1)!.t ? tangentEnds(chart) : null;
  if (tangent && !ends) found.push("The tangent must touch the line, and be drawn from an earlier time to a later one.");
  const drawn = [...runs(chart).flat(), ...(ends ?? [])];
  if (drawn.some((p) => p.t < 0 || p.t > time.max + 1e-9 || p.y < values.min - 1e-9 || p.y > values.max + 1e-9)) {
    found.push("Part of the graph falls outside its axes.");
  }
  return found;
}
