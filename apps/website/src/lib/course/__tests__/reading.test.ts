import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetReading,
  latestReading,
  lessonPathOf,
  loadPathway,
  loadReadings,
  pageOf,
  parseReadings,
  READING_KEY,
  resumeHref,
  readingLabel,
  saveReading,
  savePathway,
  type Reading,
} from "../reading";

const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";
const reading = (over: Partial<Reading> = {}): Reading => ({
  path: LESSON,
  title: "2.1 Equations of motion",
  topicId: "2.1",
  at: 100,
  ...over,
});

describe("parseReadings", () => {
  const parse = (value: unknown) => parseReadings(JSON.stringify(value));

  it("keeps a lesson path with its edition and section", () => {
    const kept = [LESSON, `${LESSON}?view=quick#motion-graphs`, `${LESSON}?syllabus=2025-2027&view=quick`, `${LESSON}?syllabus=2025-2027`, `${LESSON}#motion-graphs`, `${LESSON}?syllabus=2025-2027#motion-graphs`, `${LESSON}/area-and-direction`, `${LESSON}/area-and-direction?syllabus=2025-2027#area-with-signs`];
    for (const path of kept) expect(parse({ a: reading({ path }) }), path).toEqual({ a: reading({ path }) });
  });

  it("drops off-site, non-lesson and malformed paths", () => {
    const dropped = [
      "https://evil.example/learn/cambridge/as-level/physics/9702/a/b",
      "//evil.example/learn/cambridge/as-level/physics/9702/a/b",
      "/admin",
      "/learn/cambridge/as-level/physics/9702", // a course, not a lesson
      "/learn/cambridge/as-level/physics/9702/kinematics", // a chapter
      `${LESSON}/a-page/extra`,
      `${LESSON}?x=<script>`,
      `${LESSON}#Bad Anchor`,
      "javascript:alert(1)",
      "",
    ];
    for (const path of dropped) expect(parse({ a: reading({ path }) }), path).toEqual({});
  });

  it("drops entries with wrong field types but keeps the good ones", () => {
    const parsed = parse({
      good: reading(),
      noTitle: { ...reading(), title: undefined },
      badAt: { ...reading(), at: "1" },
      badSection: { ...reading(), section: 4 },
      nul: null,
      text: "x",
    });
    expect(Object.keys(parsed)).toEqual(["good"]);
  });

  it("returns nothing for missing, invalid or non-object storage", () => {
    for (const raw of [null, "", "{", "[]", "null", "5", '"x"']) expect(parseReadings(raw), String(raw)).toEqual({});
  });
});

describe("latestReading and readingLabel", () => {
  it("picks the most recent reading", () => {
    const readings = { a: reading({ at: 5 }), b: reading({ at: 9, topicId: "2.2" }), c: reading({ at: 7 }) };
    expect(latestReading(readings)?.topicId).toBe("2.2");
    expect(latestReading({})).toBeNull();
  });

  it("puts the section first when known", () => {
    expect(readingLabel({ title: "2.1 Equations of motion" })).toBe("2.1 Equations of motion");
    expect(readingLabel({ title: "2.1 Equations of motion", section: "Free fall" })).toBe("Free fall · 2.1 Equations of motion");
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

  it("saves, replaces per course and forgets by path", () => {
    saveReading(null, "cambridge/physics/9702", reading());
    saveReading(null, "aqa/chemistry/7405", reading({ path: "/learn/aqa/as-level/chemistry/7405/c/t", at: 200 }));
    expect(Object.keys(loadReadings(null)).sort()).toEqual(["aqa/chemistry/7405", "cambridge/physics/9702"]);

    saveReading(null, "cambridge/physics/9702", reading({ at: 300, section: "Free fall" }));
    expect(loadReadings(null)["cambridge/physics/9702"]).toMatchObject({ at: 300, section: "Free fall" });
    expect(latestReading(loadReadings(null))?.at).toBe(300);

    forgetReading(null, LESSON);
    expect(Object.keys(loadReadings(null))).toEqual(["aqa/chemistry/7405"]);
  });

  it("drops a tampered stored entry on the next save", () => {
    store.set(READING_KEY, JSON.stringify({ bad: reading({ path: "//evil" }) }));
    saveReading(null, "cambridge/physics/9702", reading());
    expect(Object.keys(loadReadings(null))).toEqual(["cambridge/physics/9702"]);
  });

  it("remembers the chosen level per course and ignores bad values", () => {
    expect(loadPathway("cambridge/physics/9702")).toBeNull();
    savePathway("cambridge/physics/9702", "full");
    savePathway("aqa/chemistry/7405", "as");
    expect(loadPathway("cambridge/physics/9702")).toBe("full");
    expect(loadPathway("aqa/chemistry/7405")).toBe("as");
    store.set("ralevel.coursePathway", JSON.stringify({ x: "a2" }));
    expect(loadPathway("x")).toBeNull();
    store.set("ralevel.coursePathway", "[1]");
    savePathway("y", "as");
    expect(loadPathway("y")).toBe("as");
    store.set("ralevel.coursePathway", "not json");
    expect(loadPathway("y")).toBeNull();
  });

  it("never throws when storage is unavailable", () => {
    const broken = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: broken, setItem: broken });
    expect(() => saveReading(null, "a", reading())).not.toThrow();
    expect(() => forgetReading(null, LESSON)).not.toThrow();
    expect(() => savePathway("a", "as")).not.toThrow();
    expect(loadReadings(null)).toEqual({});
    expect(loadPathway("a")).toBeNull();
  });

  it("never throws when localStorage itself is missing", () => {
    vi.unstubAllGlobals();
    expect(loadReadings(null)).toEqual({});
    expect(() => saveReading(null, "a", reading())).not.toThrow();
  });
});

describe("the page of a lesson", () => {
  it("is read from the address, apart from the lesson it belongs to", () => {
    const at = `${LESSON}/area-and-direction?syllabus=2025-2027#area-with-signs`;
    expect(pageOf(at)).toBe("area-and-direction");
    expect(lessonPathOf(at)).toBe(LESSON);
    expect(pageOf(`${LESSON}?view=quick`)).toBeNull();
    expect(lessonPathOf(LESSON)).toBe(LESSON);
  });

  it("is where a student carries on, with the exam years of the link they followed", () => {
    expect(resumeHref(LESSON, `${LESSON}/area-and-direction`)).toBe(`${LESSON}/area-and-direction`);
    expect(resumeHref(`${LESSON}?syllabus=2025-2027`, `${LESSON}/area-and-direction#area-with-signs`)).toBe(`${LESSON}/area-and-direction?syllabus=2025-2027#area-with-signs`);
    expect(resumeHref(LESSON, `${LESSON}?view=quick#motion-graphs`)).toBe(`${LESSON}?view=quick#motion-graphs`);
    expect(resumeHref(LESSON, LESSON)).toBe(LESSON);
  });
});
