// Phase 7.5.6, audit A08: time in use. Hidden, unfocused and untouched minutes count nothing.
import { describe, expect, it } from "vitest";
import { BEAT_MS, IDLE_MS, newMeter, step, type Meter, type MeterInput } from "../active-time";

const S = 1000;
/** Runs a list of things that happened, and returns the seconds counted. */
function run(inputs: [MeterInput["type"], number][], start: Meter = newMeter()) {
  let meter = start;
  let ms = 0;
  for (const [type, at] of inputs) {
    const next = step(meter, { type, at: at * S });
    meter = next.meter;
    ms += next.ms;
  }
  return { seconds: ms / S, meter };
}
/** A beat every 15 seconds between two times. */
const beats = (from: number, to: number): [MeterInput["type"], number][] =>
  Array.from({ length: Math.floor((to - from) / (BEAT_MS / S)) }, (_, i) => ["beat", from + (i + 1) * (BEAT_MS / S)]);

describe("time in use", () => {
  it("is nothing for a page that was opened and never touched", () => {
    expect(run(beats(0, 600)).seconds).toBe(0);
  });

  it("counts a page in steady use, to the second", () => {
    // A touch every 10 seconds for two minutes.
    const use = Array.from({ length: 13 }, (_, i): [MeterInput["type"], number] => ["use", i * 10]);
    const all = [...use, ...beats(0, 120)].sort((a, b) => a[1] - b[1]);
    expect(run(all).seconds).toBe(120);
  });

  it("stops 30 seconds after the last touch, however long the page stays open", () => {
    expect(IDLE_MS).toBe(30_000);
    expect(run([["use", 0], ...beats(0, 3600)]).seconds).toBe(30);
  });

  it("counts nothing for idle minutes, then picks up again at the next touch", () => {
    const { seconds } = run([["use", 0], ...beats(0, 600), ["use", 600], ["use", 610], ["beat", 615]]);
    // 30 s after the first touch, then 600 → 615.
    expect(seconds).toBe(45);
  });

  it("stops at once when the page is hidden, and counts nothing while it is", () => {
    const { seconds } = run([["use", 0], ["use", 8], ["hide", 10], ...beats(10, 610), ["use", 300], ["show", 610], ["beat", 625]]);
    expect(seconds).toBe(10);
  });

  it("stops at once when the window loses focus, and ignores a touch until it is back", () => {
    const { seconds } = run([["use", 0], ["blur", 5], ["use", 6], ["use", 20], ...beats(5, 125), ["focus", 125], ["use", 130], ["beat", 140]]);
    // 0 → 5 before the blur, then 130 → 140.
    expect(seconds).toBe(15);
  });

  it("starts from nothing on a page opened in the background", () => {
    const { seconds } = run([["use", 1], ["beat", 15], ["show", 20], ["focus", 20], ["use", 21], ["beat", 30]], newMeter(false, false));
    expect(seconds).toBe(9);
  });

  it("counts the last stretch when the page is left, and no more than the cutoff", () => {
    expect(run([["use", 0], ["use", 5], ["leave", 12]]).seconds).toBe(12);
    expect(run([["use", 0], ["leave", 5000]]).seconds).toBe(30);
  });

  it("adds nothing for a night asleep with the page open", () => {
    // The timer didn't fire while the computer slept. The next beat is eight hours on.
    const { seconds } = run([["use", 0], ["beat", 15], ["beat", 8 * 3600]]);
    expect(seconds).toBe(30);
  });

  it("never counts more than the cutoff in one step, or anything negative", () => {
    for (const gap of [0, 1, 14, 15, 29, 30, 31, 600, 86_400]) {
      const { ms } = step({ visible: true, focused: true, touched: 0, from: 0 }, { type: "beat", at: gap * S });
      expect(ms, `${gap} s`).toBe(Math.min(gap, 30) * S);
    }
    // A clock that went backwards.
    expect(step({ visible: true, focused: true, touched: 50 * S, from: 50 * S }, { type: "beat", at: 10 * S }).ms).toBe(0);
  });

  it("does not change the meter it is given", () => {
    const meter = newMeter();
    const copy = { ...meter };
    step(meter, { type: "use", at: 5 });
    expect(meter).toEqual(copy);
  });
});
