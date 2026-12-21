import { afterEach, describe, expect, it, vi } from "vitest";
import { CLOCK_COOKIE, clientNow, parseDays, readTestClock, shifted } from "../clock";

const DAY = 24 * 60 * 60 * 1000;

describe("parseDays", () => {
  it("reads whole days from 1 to 60", () => {
    expect(parseDays("1")).toBe(1);
    expect(parseDays("7")).toBe(7);
    expect(parseDays("60")).toBe(60);
  });

  it.each(["0", "-1", "61", "1000", "1.5", "0.5", "abc", "", " ", "NaN", "Infinity", "-Infinity", "1 2"])("is no days for %j", (value) => {
    expect(parseDays(value)).toBe(0);
  });

  it("is no days for nothing", () => {
    expect(parseDays(null)).toBe(0);
    expect(parseDays(undefined)).toBe(0);
  });

  it("takes a number with spaces or a plus the way Number does, and never goes past the limits", () => {
    for (const value of [" 3 ", "+3", "03", "3e0"]) expect(parseDays(value)).toBe(3);
    expect(parseDays("1e1")).toBe(10);
    expect(parseDays("0x10")).toBe(16);
    expect(parseDays("60.0")).toBe(60);
    expect(parseDays("60.0001")).toBe(0);
  });
});

describe("shifted", () => {
  it("moves a time forward by whole days", () => {
    expect(shifted(0, 1000)).toBe(1000);
    expect(shifted(1, 1000)).toBe(1000 + DAY);
    expect(shifted(60, 0)).toBe(60 * DAY);
  });

  it("starts from now when no time is given", () => {
    const before = Date.now();
    const result = shifted(2);
    expect(result).toBeGreaterThanOrEqual(before + 2 * DAY);
    expect(result).toBeLessThanOrEqual(Date.now() + 2 * DAY);
  });
});

describe("the browser's test clock", () => {
  afterEach(() => vi.unstubAllGlobals());
  const cookie = (value: string) => vi.stubGlobal("document", { cookie: value });

  it("reads the cookie once, and moves now forward", () => {
    cookie(`a=b; ${CLOCK_COOKIE}=2; c=d`);
    expect(readTestClock()).toBe(2);
    const now = Date.now();
    expect(clientNow()).toBeGreaterThanOrEqual(now + 2 * DAY);
    expect(clientNow()).toBeLessThanOrEqual(Date.now() + 2 * DAY);
  });

  it("is the real time without the cookie, or with a bad one", () => {
    for (const value of ["", "a=b", `${CLOCK_COOKIE}=0`, `${CLOCK_COOKIE}=-3`, `${CLOCK_COOKIE}=soon`, `${CLOCK_COOKIE}=99`]) {
      cookie(value);
      expect(readTestClock(), value).toBe(0);
      expect(Math.abs(clientNow() - Date.now()), value).toBeLessThan(1000);
    }
  });

  it("does not take a cookie whose name only ends the same", () => {
    cookie(`x${CLOCK_COOKIE}=5`);
    expect(readTestClock()).toBe(0);
  });
});
