import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { refuseWithoutKey, resetFailuresForTests } from "../key";

const { enforceRateLimit } = vi.hoisted(() => ({ enforceRateLimit: vi.fn() }));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit }));

const KEY = "k".repeat(20) + "0123456789abcdef";
const WRONG = "w".repeat(36);

const check = (authorization?: string, ip = "1.1.1.1") =>
  refuseWithoutKey(
    new Request("http://localhost/mcp", {
      method: "POST",
      headers: { "x-forwarded-for": ip, ...(authorization ? { authorization } : {}) },
    }),
  );

describe("flashcards agent key", () => {
  beforeEach(() => {
    resetFailuresForTests();
    enforceRateLimit.mockReset().mockResolvedValue(null);
    vi.stubEnv("FLASHCARDS_AGENT_KEY", KEY);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("lets the right key in", async () => {
    expect(await check(`Bearer ${KEY}`)).toBeNull();
    expect(await check(`bearer ${KEY}`)).toBeNull();
    expect(enforceRateLimit).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", undefined, /^No key sent/],
    ["wrong", `Bearer ${WRONG}`, /^Wrong key$/],
    ["a prefix of the key", `Bearer ${KEY.slice(0, -1)}`, /^Wrong key$/],
    ["sent with the wrong scheme", `Basic ${KEY}`, /^No key sent/],
    ["sent without a scheme", KEY, /^No key sent/],
    ["empty", "Bearer ", /^No key sent/],
    ["two values", `Bearer ${KEY} ${KEY}`, /^No key sent/],
  ])("refuses a key that is %s, with a plain 401", async (_name, header, message) => {
    const res = await check(header);
    expect(res?.status).toBe(401);
    expect(res?.headers.has("www-authenticate")).toBe(false);
    expect((await res?.json()).error).toMatch(message);
  });

  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["under 32 characters", "short-key"],
  ])("refuses everything when the server's key is %s", async (_name, value) => {
    vi.stubEnv("FLASHCARDS_AGENT_KEY", value);
    for (const header of [undefined, "Bearer ", `Bearer ${value}`, `Bearer ${KEY}`]) {
      const res = await check(header);
      expect(res?.status).toBe(503);
      const { error } = await res!.json();
      expect(error).toMatch(/isn't set on the server/);
      if (value) expect(error).not.toContain(value);
    }
  });

  it("answers 429 after 20 failures from one IP, while the right key still works", async () => {
    for (let i = 0; i < 20; i++) expect((await check(`Bearer ${WRONG}`))?.status).toBe(401);
    expect((await check(`Bearer ${WRONG}`))?.status).toBe(429);
    expect(await check(`Bearer ${KEY}`)).toBeNull();
    expect((await check(`Bearer ${WRONG}`, "2.2.2.2"))?.status).toBe(401);
  });

  it("forgets failures after 10 minutes", async () => {
    vi.useFakeTimers();
    try {
      for (let i = 0; i < 21; i++) await check();
      expect((await check())?.status).toBe(429);
      vi.advanceTimersByTime(10 * 60 * 1000);
      expect((await check())?.status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it("also answers 429 when the shared limiter says so", async () => {
    enforceRateLimit.mockResolvedValue(new Response(null, { status: 429 }));
    expect((await check())?.status).toBe(429);
  });

  it("never logs or returns a key", async () => {
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    );
    for (let i = 0; i < 22; i++) {
      const res = await check(`Bearer ${WRONG}`);
      const sent = JSON.stringify([...res!.headers]) + (await res!.text());
      expect(sent).not.toContain(WRONG);
      expect(sent).not.toContain(KEY);
    }
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });
});
