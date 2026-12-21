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
