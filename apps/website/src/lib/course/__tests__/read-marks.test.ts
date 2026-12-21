import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadMarks, parseMarks, READ_KEY, toggleMark } from "../read-marks";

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
});
