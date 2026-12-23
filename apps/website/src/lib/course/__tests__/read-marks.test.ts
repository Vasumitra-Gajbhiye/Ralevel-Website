import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lateTick, loadMarks, loadPages, nextPage, PAGES_KEY, parseLateTick, parseMarks, parsePages, READ_KEY, setPageDone, toggleMark } from "../read-marks";

const COURSE = "cambridge/physics/9702";

describe("parseMarks", () => {
  const parse = (value: unknown) => parseMarks(JSON.stringify(value));

  it("keeps good marks", () => {
    expect(parse({ [COURSE]: { "2.1": 100 } })).toEqual({ [COURSE]: { "2.1": 100 } });
  });

  it("returns nothing for missing, broken or wrongly shaped storage", () => {
    expect(parseMarks(null)).toEqual({});
    expect(parseMarks("{")).toEqual({});
    expect(parse([])).toEqual({});
    expect(parse("x")).toEqual({});
    expect(parse({ [COURSE]: [] })).toEqual({});
  });

  it("drops bad courses, topics and times but keeps the rest", () => {
    expect(
      parse({
        "../evil": { "2.1": 1 },
        [COURSE]: { "2.1": 100, "2": 1, "a.b": 1, "2.2": "now", "2.3": null },
      }),
    ).toEqual({ [COURSE]: { "2.1": 100 } });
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

  it("marks a lesson read, then takes the mark off", () => {
    expect(toggleMark(null, COURSE, "2.1").ok).toBe(true);
    expect(loadMarks(null)[COURSE]).toHaveProperty("2.1");
    expect(toggleMark(null, COURSE, "2.1")).toEqual({ marks: {}, ok: true });
    expect(loadMarks(null)).toEqual({});
  });

  it("keeps other lessons and courses", () => {
    toggleMark(null, COURSE, "2.1");
    toggleMark(null, COURSE, "2.2");
    toggleMark(null, "aqa/chemistry/7405", "1.1");
    toggleMark(null, COURSE, "2.1");
    expect(Object.keys(loadMarks(null)[COURSE])).toEqual(["2.2"]);
    expect(loadMarks(null)).toHaveProperty(["aqa/chemistry/7405"]);
  });

  it("recovers from malformed storage", () => {
    store.set(READ_KEY, "nope");
    expect(loadMarks(null)).toEqual({});
    expect(toggleMark(null, COURSE, "2.1").ok).toBe(true);
  });

  it("reports a failure to write and reads as empty when storage throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(loadMarks(null)).toEqual({});
    expect(toggleMark(null, COURSE, "2.1").ok).toBe(false);
  });

  describe("pages", () => {
    const ALL = ["one", "two", "three"];
    const set = (page: string, on = true) => setPageDone(null, COURSE, "2.1", page, on, ALL);
    const ticked = () => Object.keys(loadPages(null)[COURSE]?.["2.1"] ?? {}).sort();
    const lessonDone = () => Object.hasOwn(loadMarks(null)[COURSE] ?? {}, "2.1");

    it("ticks the lesson with the last page, whatever order they are done in", () => {
      set("three");
      set("one");
      expect(lessonDone()).toBe(false);
      set("two");
      expect(ticked()).toEqual(["one", "three", "two"]);
      expect(lessonDone()).toBe(true);
    });

    it("unticks the lesson when a page is unticked, and leaves the other pages", () => {
      ALL.forEach((p) => set(p));
      set("two", false);
      expect(ticked()).toEqual(["one", "three"]);
      expect(lessonDone()).toBe(false);
    });

    it("counts the pages the lesson has now, not ones it used to have", () => {
      set("gone");
      set("one");
      set("two");
      expect(lessonDone()).toBe(false);
      set("three");
      expect(lessonDone()).toBe(true);
    });

    it("keeps the first time a page was ticked", () => {
      store.set(PAGES_KEY, JSON.stringify({ [COURSE]: { "2.1": { one: 5 } } }));
      set("one");
      expect(loadPages(null)[COURSE]["2.1"].one).toBe(5);
    });

    it("says so when the browser won't keep a tick", () => {
      vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("blocked"); } });
      expect(set("one")).toBe(false);
    });
  });
});

describe("parsePages", () => {
  it("keeps good ticks and drops anything malformed", () => {
    const kept = { [COURSE]: { "2.1": { one: 100 } } };
    expect(parsePages(JSON.stringify(kept))).toEqual(kept);
    expect(parsePages(JSON.stringify({ "../evil": { "2.1": { one: 1 } }, [COURSE]: { "2.1": { one: 100, "Bad Id": 1, two: "now" }, "a.b": { one: 1 }, "2.2": [] } }))).toEqual(kept);
    for (const raw of [null, "{", "[]", '"x"']) expect(parsePages(raw)).toEqual({});
  });
});

describe("nextPage", () => {
  const pages = ["one", "two", "three"].map((id) => ({ id }));
  const next = (done: string[], last?: string | null) => nextPage(pages, Object.fromEntries(done.map((id) => [id, 1])), last)?.id;

  it("starts at the beginning, and carries on from the page last open", () => {
    expect(next([])).toBe("one");
    expect(next([], "two")).toBe("two");
    expect(next(["two"], "two")).toBe("three");
  });

  it("comes back for a page left behind, and ends when none is", () => {
    expect(next(["two", "three"], "three")).toBe("one");
    expect(next(["one", "two", "three"], "three")).toBeUndefined();
    expect(next(["one"], "a-page-that-is-gone")).toBe("two");
  });
});

describe("a tick pressed before the page could keep it", () => {
  it("travels in the address and reads back the same", () => {
    for (const tick of [{ topicId: "2.1", page: "area-and-direction" }, { topicId: "2.1" }]) expect(parseLateTick(lateTick(tick))).toEqual(tick);
  });

  it("is nothing else that can follow a #", () => {
    for (const hash of ["", "#", "#done", "#motion-graphs", "#done=", "#done=2", "#done=2.1/", "#done=2.1/Bad Id", "#done=2.1/a/b", "#done=<script>"]) expect(parseLateTick(hash), hash).toBeNull();
  });
});
