import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const after = vi.hoisted(() => vi.fn());
vi.mock("next/server", () => ({ after }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), unstable_cache: vi.fn() }));
vi.mock("@/lib/redis-cache", () => ({ invalidateRedisTags: vi.fn(async () => {}) }));

import { expireDataTags, revalidateDataTags } from "@/lib/data-cache";
import { clearEdgePages, keepLong } from "@/lib/edge-cache";

const api = vi.fn();
const answer = (status: number) => async () => new Response(JSON.stringify({ success: status === 200 }), { status });
const seconds = (n: number) => vi.advanceTimersByTimeAsync(n * 1000);

beforeEach(() => {
  vi.useFakeTimers();
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("ralevel.edge-cache")];
  vi.stubEnv("CLOUDFLARE_CACHE_PURGE_TOKEN", "secret-token");
  vi.stubGlobal("fetch", api.mockReset().mockImplementation(answer(200)));
  vi.spyOn(process, "uptime").mockReturnValue(4000);
  after.mockReset().mockImplementation((run: () => void) => run());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("clearing Cloudflare when content changes", () => {
  it("follows both ways of dropping cached data, and clears pages only", async () => {
    for (const drop of [revalidateDataTags, expireDataTags]) {
      api.mockClear();
      drop("team");
      expect(api).not.toHaveBeenCalled();
      await seconds(31);
      expect(api).toHaveBeenCalledTimes(1);
      const [url, init] = api.mock.calls[0];
      expect(url).toBe("https://api.cloudflare.com/client/v4/zones/0e568e81f1b4b7072bbb687151b8516e/purge_cache");
      expect(init).toMatchObject({ method: "POST", body: '{"tags":["page"]}', headers: { Authorization: "Bearer secret-token" } });
      await seconds(1000);
    }
  });

  it("waits until the request has finished, when the site's own copies are gone", async () => {
    after.mockImplementation(() => {});
    clearEdgePages();
    await seconds(1000);
    expect(api).not.toHaveBeenCalled();
    after.mock.calls[0][0]();
    await seconds(3);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("clears again after 1, 6 and 15 minutes, then stops", async () => {
    clearEdgePages();
    const counts = [];
    for (const wait of [3, 57, 300, 540, 86400]) {
      await seconds(wait);
      counts.push(api.mock.calls.length);
    }
    expect(counts).toEqual([1, 2, 3, 4, 4]);
  });

  it("joins a burst of changes, at most two clears a minute", async () => {
    for (let i = 0; i < 300; i++) {
      clearEdgePages();
      await seconds(1);
    }
    expect(api.mock.calls.length).toBeGreaterThanOrEqual(9);
    expect(api.mock.calls.length).toBeLessThanOrEqual(10);
    await seconds(86400);
    expect(api.mock.calls.length).toBeLessThanOrEqual(14);
  });

  it("works outside a request, such as when the server starts", async () => {
    after.mockImplementation(() => {
      throw new Error("`after` was called outside a request scope");
    });
    clearEdgePages();
    await seconds(3);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("does nothing without a token", async () => {
    vi.stubEnv("CLOUDFLARE_CACHE_PURGE_TOKEN", "");
    revalidateDataTags("team");
    await seconds(1000);
    expect([after.mock.calls.length, api.mock.calls.length, keepLong("/team")]).toEqual([0, 0, false]);
  });

  it("keeps trying while Cloudflare refuses, says so without the token, and stops asking for long copies", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    clearEdgePages();
    await seconds(1000);
    expect(keepLong("/team")).toBe(true);

    api.mockReset().mockImplementationOnce(answer(403)).mockRejectedValueOnce(new TypeError("offline secret-token")).mockImplementation(answer(429));
    expect(() => clearEdgePages()).not.toThrow();
    await seconds(3);
    expect(keepLong("/team")).toBe(false);
    await seconds(6 * 3600);
    expect(api.mock.calls.length).toBeGreaterThan(12);
    expect(warn.mock.calls.flat().join()).toContain("HTTP 403");
    expect(warn.mock.calls.flat().join()).not.toContain("secret-token");

    api.mockReset().mockImplementation(answer(200));
    await seconds(1801);
    expect(keepLong("/team")).toBe(true);
    await seconds(86400);
    expect(api).toHaveBeenCalledTimes(1);
  });
});

describe("pages that may be kept for hours", () => {
  beforeEach(async () => {
    clearEdgePages();
    await seconds(3);
  });

  it("are the ones without lesson content whose changes are all covered", () => {
    for (const path of ["/", "/about", "/apply", "/blogs", "/blogs/time-management", "/legal/privacy", "/mcq-practice", "/past-papers", "/resources", "/resources/physics", "/team", "/theory-practice"]) {
      expect([path, keepLong(path)]).toEqual([path, true]);
    }
  });

  it("never include lessons, practice, or a page nobody has checked", () => {
    for (const path of [
      "/learn", "/learn/cambridge/as-level/physics/9702/kinematics", "/revision-notes", "/practice", "/practice/physics", "/notes", "/flashcards", "/flashcards/physics",
      "/scholarships", "/scholarships/x", "/author", "/author/x", "/minecraft-funding", "/apply/resource", "/blogs/v2", "/blogs/v2/x", "/resources/physics/x", "/admin", "/team/x", "/something-new",
    ]) {
      expect([path, keepLong(path)]).toEqual([path, false]);
    }
  });

  it("are none in a server's first hour, when pages can still be the ones from its build", () => {
    vi.spyOn(process, "uptime").mockReturnValue(3599);
    expect(keepLong("/team")).toBe(false);
  });
});
