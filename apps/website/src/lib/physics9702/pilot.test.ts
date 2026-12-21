import { afterEach, expect, it, vi } from "vitest";
import { physicsPilotEnabled } from "./pilot";

afterEach(() => { vi.unstubAllEnvs(); });

it("requires an explicit local opt-in for the pilot cohort", () => {
  const course = { board: "cambridge", level: "as-level", subject: "physics", code: "9702", examYear: 2027 };
  vi.stubEnv("NODE_ENV", "development").stubEnv("VERCEL", undefined).stubEnv("PHYSICS_9702_PILOT", undefined);
  expect(physicsPilotEnabled(course)).toBe(false);
  vi.stubEnv("PHYSICS_9702_PILOT", "local");
  expect(physicsPilotEnabled(course)).toBe(true);
  for (const change of [{ board: "ocr" }, { level: "a2" }, { subject: "maths" }, { code: "9701" }, { examYear: 2028 }]) {
    expect(physicsPilotEnabled({ ...course, ...change })).toBe(false);
  }
  vi.stubEnv("NODE_ENV", "production");
  expect(physicsPilotEnabled(course)).toBe(false);
});
