import { beforeEach, describe, expect, it, vi } from "vitest";
import { forget, forgetAll, recall, remember, signInStamp } from "../personal-memory";

describe("signInStamp", () => {
  it("knows a guest from a sign-in", () => {
    expect(signInStamp("")).toBeNull();
    expect(signInStamp("theme=dark; __client_uat=0; __client_uat_Ab1-_x=0")).toBeNull();
    expect(signInStamp("theme=dark; __client_uat=1767000000")).toBe("__client_uat=1767000000");
  });

  it("changes with the sign-in, and not with the order of the cookies", () => {
    const [a, b] = ["__client_uat=1767000000", "__client_uat_Ab1-_x=1767000000"];
    expect(signInStamp(`${a}; ${b}`)).toBe(signInStamp(`${b}; x=1; ${a}`));
    expect(signInStamp("__client_uat=1767000001")).not.toBe(signInStamp(a));
  });
});

describe("the kept answer", () => {
  beforeEach(() => {
    // As in a browser: what is kept shows as the object's own keys, and the methods don't.
    const kept: Record<string, string> = Object.create({
      getItem: (key: string) => kept[key] ?? null,
      setItem: (key: string, value: string) => void (kept[key] = value),
      removeItem: (key: string) => void delete kept[key],
    });
    vi.stubGlobal("localStorage", kept);
  });

  it("is only for the same sign-in", () => {
    remember("/api/x", "first", { subjects: ["law"] });
    expect(recall("/api/x", "first")).toEqual({ subjects: ["law"] });
    // Someone else on the same computer.
    expect(recall("/api/x", "second")).toBeNull();
    forget("/api/x");
    expect(recall("/api/x", "first")).toBeNull();
  });

  it("forgets every subject's progress at once, and nothing else", () => {
    for (const url of ["/api/progress/physics", "/api/progress/law", "/api/x"]) remember(url, "first", 1);
    forgetAll("/api/progress/");
    expect(recall("/api/progress/physics", "first")).toBeNull();
    expect(recall("/api/progress/law", "first")).toBeNull();
    expect(recall("/api/x", "first")).toBe(1);
  });

  it("does without storage when the browser blocks it", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => remember("/api/x", "first", 1)).not.toThrow();
    expect(recall("/api/x", "first")).toBeNull();
    expect(() => forgetAll("/api/")).not.toThrow();
  });
});
