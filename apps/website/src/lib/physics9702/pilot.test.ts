import { afterEach, describe, expect, it, vi } from "vitest";
import { localPilotTools, physicsPilotEnabled } from "./pilot";

const course = { board: "cambridge", level: "as-level", subject: "physics", code: "9702", examYear: 2027 };
const others = [{ board: "ocr" }, { level: "a2" }, { subject: "maths" }, { code: "9701" }, { examYear: 2028 }];
const run = (mode: string, choice?: string) => vi.stubEnv("NODE_ENV", mode).stubEnv("VERCEL", undefined).stubEnv("PHYSICS_9702_PILOT", choice);

afterEach(() => { vi.unstubAllEnvs(); });

describe("on a development copy", () => {
  it("needs asking for", () => {
    for (const choice of [undefined, "", "off", "on"]) {
      run("development", choice);
      expect(physicsPilotEnabled(course)).toBe(false);
      expect(localPilotTools()).toBe(false);
    }
    run("development", "local");
    expect(physicsPilotEnabled(course)).toBe(true);
    expect(localPilotTools()).toBe(true);
    vi.stubEnv("VERCEL", "1");
    expect(physicsPilotEnabled(course)).toBe(false);
    expect(localPilotTools()).toBe(false);
  });
});

describe("on the live site", () => {
  it("is on until it is switched off", () => {
    for (const choice of [undefined, "", "local", "on"]) {
      run("production", choice);
      expect(physicsPilotEnabled(course)).toBe(true);
    }
    for (const choice of ["off", " off "]) {
      run("production", choice);
      expect(physicsPilotEnabled(course)).toBe(false);
    }
  });

  it("never has the rehearsal tools", () => {
    for (const choice of [undefined, "local", "on", "off"]) {
      run("production", choice);
      expect(localPilotTools()).toBe(false);
    }
  });
});

it("covers this one course and its exam years, wherever it runs", () => {
  for (const mode of ["development", "production"]) {
    run(mode, "local");
    for (const change of others) expect(physicsPilotEnabled({ ...course, ...change })).toBe(false);
  }
});

it("is off in tests that don't ask for a mode", () => {
  run("test", "local");
  expect(physicsPilotEnabled(course)).toBe(false);
});
