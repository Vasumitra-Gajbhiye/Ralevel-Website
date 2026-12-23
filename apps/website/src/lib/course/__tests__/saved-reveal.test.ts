import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseTarget, rememberTarget, revealIn, SAVED_SHOWN, takeTarget, type ResolvedSaved } from "../saved";

// BUG-03 in the student experience audit: "Saved. Open" led to a dashboard
// whose saved list was below the screen, so saving looked as if it had failed.

const COURSE = "cambridge/physics/9702/2025-2027";
const target = (section: string) => ({ course: COURSE, topicId: "2.1", section });
const row = (section: string, subject = "physics"): ResolvedSaved => ({
  item: { ...target(section), revision: 2, title: section, lesson: "2.1 Equations of motion", at: 1 },
  title: section,
  lesson: "2.1 Equations of motion",
  href: `/learn#${section}`,
  subject,
  removed: false,
});

describe("which saved row to show", () => {
  const physics = ["equations", "motion-graphs", "quantities", "free-fall", "projectiles"].map((s) => row(s));

  it("shows the first row there is when none was asked for", () => {
    expect(revealIn([physics], null)).toEqual({ group: 0, row: 0, expand: false });
    // An earlier subject with nothing saved is passed over.
    expect(revealIn([[], physics], null)).toEqual({ group: 1, row: 0, expand: false });
  });

  it("shows the row that was asked for, in whichever list holds it", () => {
    expect(revealIn([physics], target("motion-graphs"))).toEqual({ group: 0, row: 1, expand: false });
    expect(revealIn([[row("a-b", "chemistry")], physics], target("quantities"))).toEqual({ group: 1, row: 2, expand: false });
  });

  it("opens the whole list only for a row past the ones first shown", () => {
    expect(SAVED_SHOWN).toBe(3);
    expect(revealIn([physics], target("free-fall"))).toEqual({ group: 0, row: 3, expand: true });
    expect(revealIn([physics], target("quantities"))?.expand).toBe(false);
  });

  it("falls back to the first row when the one asked for has gone", () => {
    expect(revealIn([physics], target("removed-section"))).toEqual({ group: 0, row: 0, expand: false });
    expect(revealIn([physics], { ...target("equations"), course: "cambridge/chemistry/9701/2025-2027" })).toEqual({ group: 0, row: 0, expand: false });
  });

  it("has nothing to show when nothing is saved", () => {
    expect(revealIn([], null)).toBeNull();
    expect(revealIn([[], []], target("equations"))).toBeNull();
  });
});

describe("the request left by “Open”", () => {
  const now = 1_800_000_000_000;
  const parse = (value: unknown, at = now) => parseTarget(JSON.stringify(value), at);

  it("reads a fresh request", () => {
    expect(parse({ ...target("equations"), at: now - 1000 })).toEqual(target("equations"));
  });

  it("drops one that is stale, from the future or malformed", () => {
    expect(parse({ ...target("equations"), at: now - 6 * 60 * 1000 })).toBeNull();
    expect(parse({ ...target("equations"), at: now + 1000 })).toBeNull();
    expect(parse({ ...target("equations") })).toBeNull();
    expect(parse({ ...target("Not A Section!"), at: now })).toBeNull();
    expect(parse({ ...target("equations"), course: "https://example.com", at: now })).toBeNull();
    expect(parse(null)).toBeNull();
    expect(parseTarget("{", now)).toBeNull();
    expect(parseTarget(null, now)).toBeNull();
  });

  it("carries only the section's own identity, never an address or extra fields", () => {
    expect(parse({ ...target("equations"), at: now, href: "https://example.com", owner: "user_1" })).toEqual(target("equations"));
  });

  describe("in the browser", () => {
    let store: Map<string, string>;
    beforeEach(() => {
      store = new Map();
      vi.stubGlobal("sessionStorage", {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      });
    });
    afterEach(() => void vi.unstubAllGlobals());

    it("is used once", () => {
      rememberTarget(null, target("equations"), now);
      expect(takeTarget(null, now + 500)).toEqual(target("equations"));
      expect(takeTarget(null, now + 600)).toBeNull();
      expect(store.size).toBe(0);
    });

    it("is never read by another owner", () => {
      rememberTarget("user_a", target("equations"), now);
      expect(takeTarget(null, now)).toBeNull();
      expect(takeTarget("user_b", now)).toBeNull();
      expect(takeTarget("user_a", now)).toEqual(target("equations"));
    });

    it("does nothing when the browser blocks storage", () => {
      vi.stubGlobal("sessionStorage", {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
        removeItem: () => {
          throw new Error("blocked");
        },
      });
      expect(() => rememberTarget(null, target("equations"), now)).not.toThrow();
      expect(takeTarget(null, now)).toBeNull();
    });
  });
});
