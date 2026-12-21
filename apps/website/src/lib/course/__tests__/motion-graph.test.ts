import { describe, expect, it } from "vitest";
import { compareMotions, describeMotion, formatExact, formatValue, motion, readings, T_MAX, V_MAX } from "../motion-graph";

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
