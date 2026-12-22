// Practice addresses: what a link asks for, and what the page reads from one.
// Phase 7.5.5 added `repeats` to a check, and 7.5.6 `from`, which is only counted.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
import { readPracticeParams } from "../request";
import { ORIGINS, reviewHref, startHref } from "../urls";

const COURSE = "cambridge/physics/9702/2025-2027";
const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PHYSICS_9702_PILOT", "local");
});
afterEach(() => vi.unstubAllEnvs());

describe("a practice link", () => {
  it("says where it was pressed, when the page knows", () => {
    expect(params(startHref({ course: COURSE, topics: ["2.1"], from: "lesson" }))).toEqual({ course: "cambridge-physics-9702", topic: "2.1", from: "lesson" });
    expect(params(reviewHref({ course: COURSE, topics: ["2.1"], review: ["signed-area"], from: "home" }))).toMatchObject({ review: "signed-area", from: "home" });
    expect(startHref({ course: COURSE, topics: ["2.1"] })).not.toContain("from=");
  });

  it("asks for a repeat only when told to", () => {
    expect(params(reviewHref({ course: COURSE, topics: ["2.1"], review: ["signed-area"], repeats: true }))).toMatchObject({ repeats: "1" });
    expect(reviewHref({ course: COURSE, topics: ["2.1"], review: ["signed-area"] })).not.toContain("repeats");
    expect(reviewHref({ course: COURSE, topics: ["2.1"], review: ["signed-area"], early: true })).toContain("early=1");
  });
});

describe("what the page reads from an address", () => {
  const read = (href: string) => readPracticeParams(params(href));

  it("reads each place a set can be started from", () => {
    for (const from of ORIGINS) {
      expect(read(startHref({ course: COURSE, topics: ["2.1"], from }))?.origin, from).toBe(from);
    }
  });

  it("takes a place it doesn't know as no place, and still opens the set", () => {
    const request = readPracticeParams({ course: "cambridge-physics-9702", topic: "2.1", from: "https://evil.example/?x=<script>" });
    expect(request).toMatchObject({ topics: ["2.1"] });
    expect(request).not.toHaveProperty("origin");
    expect(readPracticeParams({ course: "cambridge-physics-9702", topic: "2.1", from: ["lesson", "home"] })).not.toHaveProperty("origin");
  });

  it("reads a repeat of a missed idea, and a check before it is due", () => {
    expect(read(reviewHref({ course: COURSE, topics: ["2.1"], review: ["signed-area"], repeats: true, from: "notebook" }))).toMatchObject({
      review: ["signed-area"],
      repeats: true,
      early: false,
      origin: "notebook",
    });
    expect(read(reviewHref({ course: COURSE, topics: ["2.1"], review: ["signed-area"], early: true }))).toMatchObject({ early: true, repeats: false });
  });

  it("is nothing at all with the pilot off", () => {
    vi.stubEnv("PHYSICS_9702_PILOT", "");
    expect(read(startHref({ course: COURSE, topics: ["2.1"], from: "lesson" }))).toBeNull();
  });
});
