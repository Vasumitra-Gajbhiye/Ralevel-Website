import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isRequested, keepInView, SETTLE_AT_MS, stepsArrival, type StepsRequest } from "../keep-in-view";

/** A row on a page: where it is, where it belongs, and how often it was put back. */
const page = (top: number) => {
  const state = { top, scrolls: 0 };
  const listeners = new Map<string, () => void>();
  return {
    state,
    listeners,
    row: { top: () => state.top, want: () => 96, scroll: () => ((state.top = 96), state.scrolls++) },
    target: { addEventListener: (type: string, run: () => void) => void listeners.set(type, run), removeEventListener: (type: string) => void listeners.delete(type) },
  };
};

describe("keeping an opened solution where it was sent", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("leaves a row alone that is where it belongs", () => {
    const p = page(96);
    keepInView(p.row, p.target);
    vi.advanceTimersByTime(3000);
    expect(p.state.scrolls).toBe(0);
    expect(p.listeners.size).toBe(0);
  });

  // The defect: a panel above finished loading after the scroll, and the solution ended 310 px down a phone screen.
  it("puts the row back when something above it grows after the scroll", () => {
    const p = page(96);
    keepInView(p.row, p.target);
    vi.advanceTimersByTime(200);
    p.state.top = 310;
    vi.advanceTimersByTime(200);
    expect(p.state).toEqual({ top: 96, scrolls: 1 });
    // And again if a second panel arrives later.
    p.state.top = 240;
    vi.advanceTimersByTime(600);
    expect(p.state).toEqual({ top: 96, scrolls: 2 });
  });

  it("ignores a few pixels", () => {
    const p = page(101);
    keepInView(p.row, p.target);
    vi.advanceTimersByTime(3000);
    expect(p.state.scrolls).toBe(0);
  });

  it("never moves the page once the person has scrolled, tapped or typed", () => {
    for (const touch of ["wheel", "touchstart", "pointerdown", "keydown"]) {
      const p = page(96);
      keepInView(p.row, p.target);
      p.listeners.get(touch)!();
      p.state.top = 400;
      vi.advanceTimersByTime(3000);
      expect(p.state.scrolls, touch).toBe(0);
      expect(p.listeners.size, touch).toBe(0);
    }
  });

  it("stops after its last look, and when told to", () => {
    const p = page(96);
    keepInView(p.row, p.target);
    vi.advanceTimersByTime(SETTLE_AT_MS.at(-1)! + 1);
    p.state.top = 500;
    vi.advanceTimersByTime(5000);
    expect(p.state.scrolls).toBe(0);

    const q = page(96);
    const stop = keepInView(q.row, q.target);
    stop();
    q.state.top = 500;
    vi.advanceTimersByTime(5000);
    expect(q.state.scrolls).toBe(0);
    expect(q.listeners.size).toBe(0);
  });
});

// BUG-01 in the student experience audit: “See the worked solution first” opened
// the answer and left the steps folded inside it.
describe("worked steps asked for by name", () => {
  const request: StepsRequest = { session: "set1", id: "p21-train-sign", revision: 2 };

  it("belong to one answer of one set, at the revision that was marked", () => {
    expect(isRequested(request, "set1", { id: "p21-train-sign", revision: 2 })).toBe(true);
    // Another row, another set, or a later version of the question never opens by it.
    expect(isRequested(request, "set1", { id: "p21-trolley-sign", revision: 2 })).toBe(false);
    expect(isRequested(request, "set2", { id: "p21-train-sign", revision: 2 })).toBe(false);
    expect(isRequested(request, "set1", { id: "p21-train-sign", revision: 3 })).toBe(false);
  });

  it("open nothing when nothing was asked for, so rows opened by hand stay as they are", () => {
    expect(isRequested(null, "set1", { id: "p21-train-sign", revision: 2 })).toBe(false);
  });

  it("always open once they arrive, and move the page only if it was left alone", () => {
    expect(stepsArrival(false)).toEqual({ open: true, move: true });
    // The student scrolled on, tapped another row or typed while the feedback was loading.
    expect(stepsArrival(true)).toEqual({ open: true, move: false });
  });
});
