import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
vi.mock("@/models/flashcardProgress", () => ({ default: {} }));

const { isLearned, isMastered } = await import("../stats");
const { progressLine } = await import("../browse");

const DAY = 24 * 60 * 60 * 1000;

describe("isLearned", () => {
  it("follows the last rating", () => {
    expect(isLearned({ lastRating: "got_it", interval: 1 })).toBe(true);
    expect(isLearned({ lastRating: "almost", interval: 2 })).toBe(true);
    expect(isLearned({ lastRating: "forgot", interval: 9 })).toBe(false);
  });

  it("judges rows without one by interval", () => {
    expect(isLearned({ interval: 1 })).toBe(false);
    expect(isLearned({ interval: 2 })).toBe(true);
    expect(isLearned({ lastRating: null, interval: 3 })).toBe(true);
  });
});

describe("isMastered", () => {
  it("needs the next review more than 21 days away", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    expect(isMastered({ due: new Date(now.getTime() + 21 * DAY) }, now)).toBe(false);
    expect(isMastered({ due: new Date(now.getTime() + 22 * DAY) }, now)).toBe(true);
  });
});

describe("progressLine", () => {
  it("leaves out due when nothing is due", () => {
    expect(progressLine({ learned: 12, total: 20, due: 5 })).toBe(
      "12 of 20 learned · 5 due",
    );
    expect(progressLine({ learned: 0, total: 20, due: 0 })).toBe("0 of 20 learned");
  });
});
