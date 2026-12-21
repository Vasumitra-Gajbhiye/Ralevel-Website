import { describe, expect, it } from "vitest";
import { chartProblems, describeChart, gradientAt, regions, runs, tableTimes, tangentEnds, valuesAt, type MotionChart } from "../chart";

const axes = { time: { max: 10, step: 1 }, values: { min: -4, max: 8, step: 2 } };
const line = (...points: [number, number][]): MotionChart => ({ shows: "velocity", ...axes, points: points.map(([t, y]) => ({ t, y })) });
/** s = ½t² + t, as one curve. */
const curve: MotionChart = {
  shows: "displacement",
  time: { max: 5, step: 1 },
  values: { min: 0, max: 12, step: 2 },
  points: [
    { t: 0, y: 0, gradient: 1 },
    { t: 4, y: 12, gradient: 5 },
  ],
  tangent: { at: 2, from: 1, to: 4 },
};
const steps: MotionChart = { ...line([0, 3], [2, 3], [2, 0], [6, 0], [6, -2], [9, -2]), shows: "acceleration" };

describe("a drawn graph", () => {
  it("follows a parabola exactly between two points with gradients", () => {
    for (const t of [0, 0.5, 1, 2, 3.3, 4]) {
      expect(valuesAt(curve, t)[0]).toBeCloseTo(0.5 * t * t + t, 9);
      expect(gradientAt(curve, t)).toBeCloseTo(t + 1, 9);
    }
  });

  it("draws its tangent through the point it touches", () => {
    const [a, b] = tangentEnds(curve)!;
    expect(a.y).toBeCloseTo(1, 9);
    expect(b.y).toBeCloseTo(10, 9);
    expect(tangentEnds(line([0, 0], [2, 4]))).toBeNull();
  });

  it("has two values where the line jumps, and none past its ends", () => {
    expect(valuesAt(steps, 2)).toEqual([3, 0]);
    expect(valuesAt(steps, 1)).toEqual([3]);
    expect(valuesAt(steps, 9.5)).toEqual([]);
    expect(runs(steps)).toHaveLength(3);
  });

  it("splits its area where it crosses the axis, with signs", () => {
    const found = regions(line([0, 0], [2, 4], [6, 4], [9, -2]));
    expect(found.map((r) => [r.from, r.to, r.area])).toEqual([
      [0, 8, 24],
      [8, 9, -1],
    ]);
    expect(regions(line([0, 0], [4, 0]))).toEqual([]);
    expect(regions(line([0, 4], [2, 0], [4, -4])).map((r) => r.area)).toEqual([4, -4]);
  });

  it("is described in values, without saying what they mean", () => {
    const text = describeChart(curve);
    expect(text).toContain("a curve from 0 to 12 metres that gets steeper");
    expect(text).toContain("It passes through 1 metres at 1 seconds and 10 metres at 4 seconds.");
    expect(describeChart(line([0, 4], [2, 4], [4, 0]))).toBe(
      "From 0 to 2 seconds, level at 4 metres per second. From 2 to 4 seconds, a straight line from 4 to 0 metres per second.",
    );
    expect(`${text} ${describeChart(steps)}`).not.toMatch(/gradient|area|speed(ing)? up|slow/i);
  });

  it("lists every time worth reading", () => {
    expect(tableTimes([line([0, 0], [2.5, 4], [4, 4])])).toEqual([0, 1, 2, 2.5, 3, 4]);
  });
});

describe("chartProblems", () => {
  it("finds nothing wrong with a good graph", () => {
    for (const chart of [curve, steps, line([0, 0], [10, 8])]) expect(chartProblems(chart)).toEqual([]);
  });

  it.each([
    ["one point", line([0, 0]), /at least two points/],
    ["points out of order", line([2, 0], [1, 4]), /time order/],
    ["a line off the axes", line([0, 0], [4, 20]), /outside its axes/],
    ["an axis with part steps", { ...line([0, 0], [4, 4]), values: { min: 0, max: 7, step: 2 } }, /whole steps/],
    ["an axis with no zero", { ...line([0, 3], [4, 4]), values: { min: 2, max: 8, step: 2 } }, /include 0/],
    ["half a curve", { ...curve, points: [curve.points[0], { t: 4, y: 12 }] }, /both ends/],
    ["a backwards tangent", { ...curve, tangent: { at: 2, from: 4, to: 1 } }, /tangent must touch/],
  ] as [string, MotionChart, RegExp][])("explains %s", (_, chart, message) => {
    expect(chartProblems(chart).join(" ")).toMatch(message);
  });
});
