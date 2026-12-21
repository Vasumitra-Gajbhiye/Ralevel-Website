import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: vi.fn() }));

const { outlineCoverage } = await import("../coverage");

const outline = {
  outlineId: "o1",
  label: "CAIE 9702 AS",
  revision: 1,
  years: "2025-2027",
  totalPoints: 4,
  points: { "1.1": ["d:a", "d:b"], "1.2": ["d:c"], "1.3": [] },
};

describe("outlineCoverage", () => {
  it("is hidden until a tagged card is studied", () => {
    expect(outlineCoverage(outline, new Set(["d:z"]), new Set(["d:z"]))).toBeNull();
  });

  it("needs every card of a point learned", () => {
    const studied = new Set(["d:a", "d:b", "d:c"]);
    expect(outlineCoverage(outline, studied, new Set(["d:a", "d:c"]))).toEqual({
      outlineId: "o1",
      label: "CAIE 9702 AS",
      learnedPoints: 1,
      totalPoints: 4,
    });
    expect(outlineCoverage(outline, studied, studied)?.learnedPoints).toBe(2);
  });

  it("never counts a point with no cards", () => {
    const all = new Set(["d:a", "d:b", "d:c"]);
    expect(outlineCoverage(outline, all, all)).toMatchObject({ learnedPoints: 2, totalPoints: 4 });
  });
});
