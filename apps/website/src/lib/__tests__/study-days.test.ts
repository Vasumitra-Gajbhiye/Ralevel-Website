import { afterEach, expect, it, vi } from "vitest";
import { readWeek, saveWeek, recordStudyDay } from "../study-days";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("counts multiple sessions once, keeps goals per account and rolls over on Monday", () => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, value: string) => values.set(key, value),
  });
  vi.useFakeTimers();
  const sunday = new Date(2027, 0, 3, 20);
  vi.setSystemTime(sunday);
  saveWeek({ goal: 5, days: [] }, "first");
  recordStudyDay("first");
  recordStudyDay("first");
  expect(readWeek(sunday, "first")).toEqual({ goal: 5, days: ["2027-1-3"] });
  expect(readWeek(sunday, "second")).toEqual({ goal: 3, days: [] });
  expect(readWeek(sunday)).toEqual({ goal: 3, days: [] });
  expect(readWeek(new Date(2027, 0, 4), "first")).toEqual({
    goal: 5,
    days: [],
  });
});
it("allows a session to finish when the browser blocks storage", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
  });
  expect(() => recordStudyDay()).not.toThrow();
});
