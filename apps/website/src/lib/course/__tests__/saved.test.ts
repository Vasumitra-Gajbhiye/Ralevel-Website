import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadSaved,
  parseSaved,
  resolveSaved,
  SAVED_KEY,
  toggleSaved,
  type SavedLesson,
  type SavedSection,
} from "../saved";

const COURSE = "cambridge/physics/9702/2025-2027";
const item = (over: Partial<Omit<SavedSection, "at">> = {}): Omit<SavedSection, "at"> => ({
  course: COURSE,
  topicId: "2.1",
  section: "motion-graphs",
  revision: 1,
  title: "Motion graphs",
  lesson: "2.1 Equations of motion",
  ...over,
});
const stored = (over: Partial<SavedSection> = {}): SavedSection => ({ ...item(), at: 100, ...over });

const lesson = (over: Partial<SavedLesson> = {}): SavedLesson => ({
  course: COURSE,
  topicId: "2.1",
  title: "2.1 Equations of motion",
  subject: "physics",
  href: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion",
  sections: {
    "motion-graphs": {
      title: "Motion graphs",
      href: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion#motion-graphs",
    },
  },
  ...over,
});

describe("parseSaved", () => {
  const parse = (value: unknown) => parseSaved(JSON.stringify(value));

  it("keeps a well-formed section", () => {
    expect(parse([stored()])).toEqual([stored()]);
  });

  it("returns nothing for missing, broken or non-list storage", () => {
    expect(parseSaved(null)).toEqual([]);
    expect(parseSaved("{")).toEqual([]);
    expect(parse({ a: 1 })).toEqual([]);
    expect(parse("text")).toEqual([]);
  });

  it("drops malformed entries and keeps the good ones", () => {
    const bad = [
      null,
      "x",
      stored({ course: "cambridge/physics/9702" }),
      stored({ course: "../physics/9702/2025-2027" }),
      stored({ topicId: "2" }),
      stored({ topicId: "a.b" }),
      stored({ section: "Bad Section" }),
      stored({ section: "" }),
      stored({ revision: Number.NaN }),
      { ...stored(), at: "now" },
      { ...stored(), title: 5 },
      stored({ title: "x".repeat(500) }),
      stored({ lesson: "x".repeat(500) }),
    ];
    expect(parse([...bad, stored({ section: "free-fall" })])).toEqual([stored({ section: "free-fall" })]);
  });

  it("drops duplicates, keeping the first", () => {
    expect(parse([stored({ at: 300 }), stored({ at: 100 })])).toEqual([stored({ at: 300 })]);
  });

  it("does not carry unknown fields", () => {
    expect(parse([{ ...stored(), extra: "<script>" }])).toEqual([stored()]);
  });
});

describe("local storage", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("saves, then removes on a second toggle", () => {
    const first = toggleSaved(null, item());
    expect(first.ok).toBe(true);
    expect(first.saved).toHaveLength(1);
    expect(loadSaved(null)).toHaveLength(1);

    const second = toggleSaved(null, item());
    expect(second).toEqual({ saved: [], ok: true });
    expect(loadSaved(null)).toEqual([]);
  });

  it("lists the newest first", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(100).mockReturnValueOnce(200);
    toggleSaved(null, item({ section: "quantities" }));
    toggleSaved(null, item({ section: "free-fall" }));
    expect(loadSaved(null).map((s) => s.section)).toEqual(["free-fall", "quantities"]);
    vi.restoreAllMocks();
  });

  it("keeps the same section of two editions apart", () => {
    toggleSaved(null, item());
    toggleSaved(null, item({ course: "cambridge/physics/9702/2028-2030" }));
    expect(loadSaved(null)).toHaveLength(2);
    toggleSaved(null, item());
    expect(loadSaved(null).map((s) => s.course)).toEqual(["cambridge/physics/9702/2028-2030"]);
  });

  it("recovers from malformed storage", () => {
    store.set(SAVED_KEY, "not json");
    expect(loadSaved(null)).toEqual([]);
    expect(toggleSaved(null, item()).saved).toHaveLength(1);
  });

  it("reports a failure to write", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(toggleSaved(null, item()).ok).toBe(false);
  });

  it("reads as empty when storage throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(loadSaved(null)).toEqual([]);
  });
});

describe("resolveSaved", () => {
  it("uses the current title and address", () => {
    const renamed = lesson({
      sections: { "motion-graphs": { title: "Reading motion graphs", href: "/new#motion-graphs" } },
    });
    expect(resolveSaved([stored()], [renamed])).toEqual([
      {
        item: stored(),
        title: "Reading motion graphs",
        lesson: "2.1 Equations of motion",
        href: "/new#motion-graphs",
        subject: "physics",
        removed: false,
      },
    ]);
  });

  it("sends a removed section to its lesson", () => {
    const [resolved] = resolveSaved([stored({ section: "gone" })], [lesson()]);
    expect(resolved).toMatchObject({ removed: true, href: lesson().href, title: "Motion graphs" });
  });

  it("is not fooled by inherited object keys", () => {
    const [resolved] = resolveSaved([stored({ section: "constructor" })], [lesson()]);
    expect(resolved.removed).toBe(true);
  });

  it("matches the edition as well as the lesson", () => {
    const other = lesson({ course: "cambridge/physics/9702/2028-2030", subject: "physics" });
    expect(resolveSaved([stored()], [other])).toEqual([]);
  });

  it("hides sections of unknown lessons without deleting them", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    toggleSaved(null, item({ topicId: "9.9" }));
    toggleSaved(null, item());
    expect(resolveSaved(loadSaved(null), [lesson()])).toHaveLength(1);
    expect(loadSaved(null)).toHaveLength(2);
    vi.unstubAllGlobals();
  });
});
