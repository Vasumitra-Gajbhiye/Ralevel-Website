// Straight-line velocity–time graphs. Pure, so the interactive graph, worked
// examples and tests share one set of sums. SI units throughout.

import type { MotionGraph } from "./lessons/types";

export const T_MAX = 6;
export const V_MAX = 8;

export type Motion = {
  /** Gradient of the line. */
  acceleration: number;
  /** When the velocity passes through zero part-way, or null. */
  zeroAt: number | null;
  /** Area above the time axis, zero or more. */
  forwards: number;
  /** Area below the time axis, zero or less. */
  backwards: number;
  displacement: number;
  distance: number;
};

export function velocityAt({ start, end, duration }: MotionGraph, t: number) {
  return start + ((end - start) * t) / duration;
}

export function motion(graph: MotionGraph): Motion {
  const { start, end, duration } = graph;
  if (!(duration > 0)) throw new RangeError("A motion graph needs a time interval above zero");
  const crosses = start * end < 0;
  const zeroAt = crosses ? (duration * start) / (start - end) : null;
  const parts = crosses
    ? [(start * zeroAt!) / 2, (end * (duration - zeroAt!)) / 2]
    : [((start + end) * duration) / 2];
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const forwards = sum(parts.filter((p) => p > 0));
  const backwards = sum(parts.filter((p) => p < 0));
  return {
    acceleration: (end - start) / duration,
    zeroAt,
    forwards,
    backwards,
    displacement: forwards + backwards,
    distance: forwards - backwards,
  };
}

/** At most two decimals, a real minus sign and never "−0". */
export function formatValue(value: number, { plus = false } = {}) {
  const rounded = Math.round(value * 100) / 100;
  if (rounded === 0) return "0";
  const sign = rounded < 0 ? "−" : plus ? "+" : "";
  return sign + String(Math.abs(rounded));
}

export const isRounded = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) > 1e-9;

/** "2.67" becomes "about 2.67" when the exact value has more digits. */
export const formatExact = (value: number) => (isRounded(value) ? "about " : "") + formatValue(value);

/** One reading for each whole second. */
export const readings = (graph: MotionGraph) =>
  Array.from({ length: Math.floor(graph.duration) + 1 }, (_, t) => ({ t, v: velocityAt(graph, t) }));

/** The motion in words, for anyone who can't see the line. */
export function describeMotion(graph: MotionGraph) {
  const { start, end, duration } = graph;
  const over = `${duration} second${duration === 1 ? "" : "s"}`;
  if (start === end) {
    return start === 0
      ? `The object stays still for ${over}.`
      : `The velocity stays at ${formatValue(start)} metres per second for ${over}. The object moves ${start > 0 ? "forwards" : "backwards"} throughout.`;
  }
  const { zeroAt } = motion(graph);
  const change = `The velocity changes steadily from ${formatValue(start)} to ${formatValue(end)} metres per second in ${over}.`;
  if (zeroAt !== null) {
    const [first, then] = start > 0 ? ["forwards", "backwards"] : ["backwards", "forwards"];
    return `${change} The object moves ${first}, stops for an instant at ${formatExact(zeroAt)} seconds, then moves ${then}.`;
  }
  const way = start > 0 || end > 0 ? "forwards" : "backwards";
  if (start === 0) return `${change} The object starts from rest and moves ${way}.`;
  return `${change} The object moves ${way} ${end === 0 ? "until it stops" : "throughout"}.`;
}

/** What two graphs share and where they differ. */
export function compareMotions(a: MotionGraph, b: MotionGraph) {
  const [x, y] = [motion(a), motion(b)];
  const same = (p: number, q: number) => Math.abs(p - q) < 1e-9;
  const gradient = same(x.acceleration, y.acceleration)
    ? "Same gradient, so the same acceleration."
    : "Different gradients, so different accelerations.";
  const area = same(x.displacement, y.displacement)
    ? "Same signed area, so the same displacement."
    : "Different signed areas, so different displacements.";
  return `${gradient} ${area}`;
}

/* ------------------------------ The explorer ------------------------------ */

/**
 * Where a student is with the graph they were asked about.
 *
 * `first`: the graph is still the one the prediction was about, so the reply to
 * the prediction is about what is on screen.
 * `task`: only the end velocity has changed, which is what the reply asks for.
 * `done`: the end velocity is the one asked for.
 * `free`: the start or the time has changed. Nothing said about the first graph
 * applies any more, so nothing about it is said.
 */
export type Stage = "first" | "task" | "done" | "free";

export function explorerStage(first: MotionGraph, graph: MotionGraph, goalEnd: number): Stage {
  // The task is “keep the start and the time, change the end”. Reaching the same end another way isn’t it.
  if (graph.start !== first.start || graph.duration !== first.duration) return "free";
  if (graph.end === first.end) return "first";
  return graph.end === goalEnd ? "done" : "task";
}

const about = (value: number) => (isRounded(value) ? "≈ " : "") + formatValue(value);

/** "8 m displacement, 10 m distance": one graph's totals, to name it by once it is no longer on screen. */
export const totals = (graph: MotionGraph) => {
  const m = motion(graph);
  return `${about(m.displacement)} m displacement, ${about(m.distance)} m distance`;
};

/** The three results of the graph on screen, short enough to sit beside the control that changes them. */
export function liveValues(graph: MotionGraph) {
  const m = motion(graph);
  return { displacement: `${about(m.displacement)} m`, distance: `${about(m.distance)} m`, acceleration: `${about(m.acceleration)} m s⁻²` };
}

/** What a screen reader hears once a change has settled. `after` is said last. */
export function spokenResults(graph: MotionGraph, after = "") {
  const m = motion(graph);
  return `Acceleration ${formatExact(m.acceleration)} metres per second squared. Displacement ${formatExact(m.displacement)} metres. Distance ${formatExact(m.distance)} metres.${after ? ` ${after}` : ""}`;
}

/**
 * Where a straight line's areas come from, as sums a student could write on
 * paper: one line for each area, then how they combine. Signs are kept inside
 * each sum, so a backwards area is negative before anything is added.
 */
export function areaWorking(graph: MotionGraph): { areas: string[]; totals: string[] } {
  const { start, end, duration } = graph;
  const m = motion(graph);
  const speed = (v: number) => (v < 0 ? `(${formatValue(v)} m s⁻¹)` : `${formatValue(v)} m s⁻¹`);
  const equals = (v: number) => `${isRounded(v) ? "≈" : "="} ${formatValue(v)} m`;
  const time = (t: number) => `${formatValue(t)} s`;
  if (m.zeroAt === null) {
    const sum =
      start === end
        ? `${time(duration)} × ${speed(start)}`
        : start === 0 || end === 0
          ? `½ × ${time(duration)} × ${speed(start || end)}`
          : `½ × (${formatValue(start)} ${end < 0 ? "−" : "+"} ${formatValue(Math.abs(end))}) m s⁻¹ × ${time(duration)}`;
    return {
      areas: [`0 to ${time(duration)}: ${sum} ${equals(m.displacement)}`],
      totals: [
        m.displacement < 0
          ? `All of it is below the axis. Displacement ${equals(m.displacement)}. Distance ${equals(m.distance)}.`
          : `None of it is below the axis. Displacement and distance are both ${formatExact(m.distance)} m.`,
      ],
    };
  }
  const [a, b] = start > 0 ? [m.forwards, m.backwards] : [m.backwards, m.forwards];
  const size = (v: number) => formatValue(Math.abs(v));
  return {
    areas: [
      `0 to ${time(m.zeroAt)}: ½ × ${time(m.zeroAt)} × ${speed(start)} ${equals(a)}`,
      `${formatValue(m.zeroAt)} to ${time(duration)}: ½ × ${time(duration - m.zeroAt)} × ${speed(end)} ${equals(b)}`,
    ],
    totals: [
      `Displacement adds them with their signs: ${formatValue(a)} ${b < 0 ? "−" : "+"} ${size(b)} ${equals(m.displacement)}`,
      `Distance adds their sizes: ${size(a)} + ${size(b)} ${equals(m.distance)}`,
    ],
  };
}
