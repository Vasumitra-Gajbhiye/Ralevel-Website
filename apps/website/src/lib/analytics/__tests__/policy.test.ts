import { describe, expect, it } from "vitest";
import { analyticsPolicy, type AnalyticsEnv } from "../policy";

const TOKEN = "phc_test_token";
const env = (over: AnalyticsEnv = {}): AnalyticsEnv => ({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN, ...over });

describe("local and test builds", () => {
  it("send nothing by default, even with a project token in the environment", () => {
    expect(analyticsPolicy(env())).toEqual({ live: false, reason: "development" });
  });

  it("send nothing under test, whatever else is set", () => {
    expect(analyticsPolicy(env({ NODE_ENV: "test", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" }))).toEqual({ live: false, reason: "test" });
  });

  it("send only when a developer opts in with exactly \"true\"", () => {
    expect(analyticsPolicy(env({ NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" }))).toEqual({ live: true, reason: "dev-opt-in" });
    for (const value of ["TRUE", "1", "yes", " true", ""]) {
      expect(analyticsPolicy(env({ NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: value })).live, value).toBe(false);
    }
  });

  it("send nothing without a project token", () => {
    for (const token of [undefined, "", "   "]) {
      expect(analyticsPolicy(env({ NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: token, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" }))).toEqual({ live: false, reason: "no-token" });
    }
  });

  it("treat a missing NODE_ENV as local", () => {
    expect(analyticsPolicy({ NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN }).live).toBe(false);
  });
});

describe("a pilot rehearsal", () => {
  it("sends nothing on the server, even when a developer has opted in", () => {
    expect(analyticsPolicy(env({ PHYSICS_9702_PILOT: "local", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" }))).toEqual({ live: false, reason: "pilot-rehearsal" });
  });

  it("sends nothing in the browser, which only sees the public flag", () => {
    expect(analyticsPolicy(env({ NEXT_PUBLIC_PILOT_REHEARSAL: "1", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" }))).toEqual({ live: false, reason: "pilot-rehearsal" });
  });

  it("counts any value of the switch, so a typo can't turn reporting on", () => {
    expect(analyticsPolicy(env({ PHYSICS_9702_PILOT: "Local ", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" })).live).toBe(false);
  });
});

describe("production", () => {
  it("reports as before", () => {
    expect(analyticsPolicy(env({ NODE_ENV: "production" }))).toEqual({ live: true, reason: "production" });
  });

  it("ignores the pilot switch, as the pilot itself does", () => {
    expect(analyticsPolicy(env({ NODE_ENV: "production", PHYSICS_9702_PILOT: "local" }))).toEqual({ live: true, reason: "production" });
  });

  it("sends nothing without a project token", () => {
    expect(analyticsPolicy({ NODE_ENV: "production" })).toEqual({ live: false, reason: "no-token" });
  });
});
