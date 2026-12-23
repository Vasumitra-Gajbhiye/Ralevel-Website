import { describe, expect, it } from "vitest";
import { compareMotions, describeMotion, explorerStage, formatExact, formatValue, liveValues, motion, readings, spokenResults, T_MAX, totals, V_MAX } from "../motion-graph";

describe("motion", () => {
  it("matches the plan's acceptance example: +6 to −2 m/s in 4 s", () => {
    expect(motion({ start: 6, end: -2, duration: 4 })).toEqual({
      acceleration: -2,
      zeroAt: 3,
      forwards: 9,
      backwards: -1,
      displacement: 8,
      distance: 10,
    });
  });

  it("gives 12 m for both once the end velocity is zero", () => {
    const m = motion({ start: 6, end: 0, duration: 4 });
    expect([m.displacement, m.distance, m.zeroAt]).toEqual([12, 12, null]);
  });

  it("handles steady, always negative, still and backwards-first motion", () => {
    expect(motion({ start: 4, end: 4, duration: 4 })).toMatchObject({ acceleration: 0, displacement: 16, distance: 16 });
    expect(motion({ start: -2, end: -6, duration: 4 })).toMatchObject({ acceleration: -1, displacement: -16, distance: 16, zeroAt: null });
    expect(motion({ start: 0, end: 0, duration: 4 })).toMatchObject({ displacement: 0, distance: 0 });
    // The worked example in the lesson.
    expect(motion({ start: -3, end: 6, duration: 6 })).toMatchObject({ acceleration: 1.5, zeroAt: 2, displacement: 9, distance: 15 });
  });

  it("agrees with average velocity × time for every graph the controls allow", () => {
    for (let start = -V_MAX; start <= V_MAX; start++)
      for (let end = -V_MAX; end <= V_MAX; end++)
        for (let duration = 1; duration <= T_MAX; duration++) {
          const m = motion({ start, end, duration });
          expect(m.displacement).toBeCloseTo(((start + end) / 2) * duration, 9);
          expect(m.distance).toBeGreaterThanOrEqual(Math.abs(m.displacement) - 1e-9);
          expect(m.forwards).toBeGreaterThanOrEqual(0);
          expect(m.backwards).toBeLessThanOrEqual(0);
        }
  });

  it("refuses an interval that isn't above zero", () => {
    expect(() => motion({ start: 1, end: 2, duration: 0 })).toThrow(RangeError);
    expect(() => motion({ start: 1, end: 2, duration: NaN })).toThrow(RangeError);
  });
});

describe("words and numbers", () => {
  it("formats with a real minus sign and never minus zero", () => {
    expect([formatValue(-2), formatValue(-0), formatValue(-0.001), formatValue(8 / 3)]).toEqual(["−2", "0", "0", "2.67"]);
    expect(formatValue(9, { plus: true })).toBe("+9");
    expect([formatExact(8 / 3), formatExact(1.5)]).toEqual(["about 2.67", "1.5"]);
  });

  it("describes direction and turning points", () => {
    expect(describeMotion({ start: 6, end: -2, duration: 4 })).toContain("forwards, stops for an instant at 3 seconds, then moves backwards");
    expect(describeMotion({ start: -2, end: -6, duration: 4 })).toContain("backwards throughout");
    expect(describeMotion({ start: 0, end: 6, duration: 1 })).toContain("in 1 second. The object starts from rest and moves forwards.");
    expect(describeMotion({ start: -6, end: 0, duration: 2 })).toContain("moves backwards until it stops");
    expect(describeMotion({ start: 0, end: 0, duration: 4 })).toBe("The object stays still for 4 seconds.");
  });

  it("gives a reading for each second", () => {
    expect(readings({ start: 6, end: -2, duration: 4 }).map((r) => r.v)).toEqual([6, 4, 2, 0, -2]);
  });

  it("separates gradient from area when comparing", () => {
    const text = compareMotions({ start: 6, end: -2, duration: 4 }, { start: 8, end: 0, duration: 4 });
    expect(text).toBe("Same gradient, so the same acceleration. Different signed areas, so different displacements.");
    expect(compareMotions({ start: 6, end: 0, duration: 2 }, { start: 2, end: 4, duration: 2 })).toContain("Same signed area");
  });
});

// EDU-01 in the student experience audit: after the graph changed, the reply to the
// first prediction stayed beside the new results, and “Change the end velocity to 0”
// stayed on screen with the end already at 0.
describe("where a student is with the graph they were asked about", () => {
  const first = { start: 6, end: -2, duration: 4 };
  const stage = (graph: typeof first) => explorerStage(first, graph, 0);

  it("is the first graph only while nothing has changed", () => {
    expect(stage(first)).toBe("first");
    expect(stage({ ...first })).toBe("first");
  });

  it("is the task while only the end velocity has moved, and done at the end asked for", () => {
    expect(stage({ ...first, end: -1 })).toBe("task");
    expect(stage({ ...first, end: 3 })).toBe("task");
    expect(stage({ ...first, end: 0 })).toBe("done");
  });

  it("is free as soon as the start or the time changes, whatever the end is", () => {
    // The audit's case: Always backwards, then the end raised to 0. The end matches, the task doesn't.
    expect(stage({ start: -2, end: 0, duration: 4 })).toBe("free");
    expect(stage({ start: -2, end: -6, duration: 4 })).toBe("free");
    expect(stage({ start: 0, end: 0, duration: 4 })).toBe("free");
    expect(stage({ start: 6, end: 0, duration: 5 })).toBe("free");
    expect(stage({ start: 6, end: -2, duration: 3 })).toBe("free");
  });

  it("goes back to the first graph on a full reset", () => {
    expect(stage({ start: 6, end: -2, duration: 4 })).toBe("first");
  });
});

describe("the results beside the control", () => {
  it("gives the three cases the plan names", () => {
    expect(motion({ start: 6, end: -2, duration: 4 })).toMatchObject({ acceleration: -2, displacement: 8, distance: 10 });
    expect(motion({ start: 6, end: 0, duration: 4 })).toMatchObject({ acceleration: -1.5, displacement: 12, distance: 12 });
    expect(motion({ start: -2, end: 0, duration: 4 })).toMatchObject({ acceleration: 0.5, displacement: -4, distance: 4 });
  });

  it("says them in a line short enough for a phone", () => {
    expect(liveValues({ start: 6, end: 0, duration: 4 })).toEqual({ displacement: "12 m", distance: "12 m", acceleration: "−1.5 m s⁻²" });
    expect(liveValues({ start: -2, end: 0, duration: 4 })).toEqual({ displacement: "−4 m", distance: "4 m", acceleration: "0.5 m s⁻²" });
    // One step on the way to zero: the distance isn't a round number, and says so.
    expect(liveValues({ start: 6, end: -1, duration: 4 })).toEqual({ displacement: "10 m", distance: "≈ 10.57 m", acceleration: "−1.75 m s⁻²" });
    expect(liveValues({ start: 0, end: 0, duration: 4 })).toEqual({ displacement: "0 m", distance: "0 m", acceleration: "0 m s⁻²" });
  });

  it("names the first graph by its totals once it is off screen", () => {
    expect(totals({ start: 6, end: -2, duration: 4 })).toBe("8 m displacement, 10 m distance");
  });

  it("is read out once, with what was reached said last", () => {
    expect(spokenResults({ start: 6, end: 0, duration: 4 }, "Nothing is below the axis.")).toBe(
      "Acceleration −1.5 metres per second squared. Displacement 12 metres. Distance 12 metres. Nothing is below the axis.",
    );
    expect(spokenResults({ start: -2, end: 0, duration: 4 })).toBe("Acceleration 0.5 metres per second squared. Displacement −4 metres. Distance 4 metres.");
  });
});
