// The proxy's own decisions, with the sign-in service replaced by a stand-in that only records
// whether a signed-in user was demanded. It shows what this site asks for, not what the service does.
import { afterEach, describe, expect, it, vi } from "vitest";

const protect = vi.hoisted(() => ({ calls: 0, userId: null as string | null }));

vi.mock("@clerk/nextjs/server", () => ({
  clerkMiddleware: (handler: (auth: unknown, req: unknown) => unknown) => (req: unknown) =>
    handler(Object.assign(async () => ({ userId: protect.userId }), { protect: async () => void protect.calls++ }), req),
  createRouteMatcher: (patterns: string[]) => {
    const tests = patterns.map((p) => new RegExp(`^${p}$`));
    return (req: { nextUrl: { pathname: string } }) => tests.some((t) => t.test(req.nextUrl.pathname));
  },
}));

const GUEST_ONLY = { NODE_ENV: "development", VERCEL: "", PHYSICS_9702_PILOT: "local", MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_pilot_one", PILOT_ACCOUNTS: "off" };

async function visit(path: string, env: Record<string, string>) {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  protect.calls = 0;
  const { NextRequest } = await import("next/server");
  const proxy = (await import("../proxy")).default as unknown as (req: unknown) => Promise<Response>;
  const res = await proxy(new NextRequest(`http://localhost${path}`));
  return { status: res.status, text: res.status === 403 ? await res.text() : "", cache: res.headers.get("cache-control"), demanded: protect.calls, kept: res.headers.get("x-middleware-rewrite") };
}

describe("the proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    protect.userId = null;
  });

  it("closes every sign-in and sign-up page in a guest-only rehearsal, and says the work is kept", async () => {
    for (const path of ["/sign-in", "/sign-up", "/sign-in/factor-one", "/sign-up/verify-email-address", "/sign-in/sso-callback"]) {
      const res = await visit(path, GUEST_ONLY);
      expect([path, res.status, res.cache]).toEqual([path, 403, "no-store"]);
      expect(res.text).toMatch(/closed for this session.*stays in this browser/);
    }
  });

  it("leaves every other page open to a guest in a guest-only rehearsal", async () => {
    for (const path of ["/", "/practice", "/practice/rehearsal-check", "/learn/cambridge/as-level/physics/9702", "/api/practice/check", "/api/learn/reports", "/sign-in-help", "/signing"]) {
      expect([path, (await visit(path, GUEST_ONLY)).status, protect.calls]).toEqual([path, 200, 0]);
    }
  });

  it("answers a guest at a staff address itself in a guest-only rehearsal, and never hands them to the sign-in service", async () => {
    for (const path of ["/admin", "/admin/courses/physics-9702", "/api/admin/courses/items", "/api/admin/courses/refresh", "/tasks", "/api/tasks/list"]) {
      const res = await visit(path, GUEST_ONLY);
      expect([path, res.status, res.cache, res.demanded]).toEqual([path, 403, "no-store", 0]);
      expect(res.text).toMatch(/closed for this session/);
    }
  });

  it("still checks a browser that was signed in before a guest-only rehearsal began", async () => {
    protect.userId = "user_1";
    for (const path of ["/admin/courses/physics-9702", "/api/admin/courses/items", "/tasks"]) {
      expect([path, await visit(path, GUEST_ONLY)]).toMatchObject([path, { status: 200, demanded: 1 }]);
    }
  });

  it("asks staff to sign in as usual when a rehearsal allows accounts", async () => {
    for (const path of ["/admin/courses/physics-9702", "/api/admin/courses/items", "/tasks"]) {
      expect([path, await visit(path, { ...GUEST_ONLY, PILOT_ACCOUNTS: "on" })]).toMatchObject([path, { status: 200, demanded: 1 }]);
    }
  });

  it("never closes sign-in anywhere but a guest-only rehearsal on this computer", async () => {
    const elsewhere: Record<string, string>[] = [
      { ...GUEST_ONLY, PILOT_ACCOUNTS: "on" },
      { ...GUEST_ONLY, PILOT_ACCOUNTS: "" },
      { ...GUEST_ONLY, NODE_ENV: "production" },
      { ...GUEST_ONLY, VERCEL: "1" },
      { ...GUEST_ONLY, PHYSICS_9702_PILOT: "" },
      { ...GUEST_ONLY, MONGODB_URI: "mongodb+srv://example.invalid/ralevel" },
      { ...GUEST_ONLY, MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_test" },
      { ...GUEST_ONLY, MONGODB_URI: "mongodb://127.0.0.1:27017/ralevel_pilot_one" },
    ];
    for (const env of elsewhere) {
      for (const path of ["/sign-in", "/sign-up"]) expect([env, path, (await visit(path, env)).status]).toEqual([env, path, 200]);
    }
  });

  it("demands a signed-in user for staff pages on the live site, and for nothing a student reads", async () => {
    const live = { NODE_ENV: "production", VERCEL: "", PHYSICS_9702_PILOT: "", MONGODB_URI: "mongodb+srv://example.invalid/ralevel", PILOT_ACCOUNTS: "" };
    expect((await visit("/api/admin/courses/items", live)).demanded).toBe(1);
    expect((await visit("/admin", live)).demanded).toBe(1);
    for (const path of ["/", "/learn/cambridge/as-level/physics/9702", "/api/practice/check", "/notes"]) expect([path, (await visit(path, live)).demanded]).toEqual([path, 0]);
  });

  const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";
  const site = (choice: string) => ({ NODE_ENV: "production", VERCEL: "", PHYSICS_9702_PILOT: choice, MONGODB_URI: "mongodb+srv://example.invalid/ralevel", PILOT_ACCOUNTS: "" });

  it("opens an address with options from where its page is kept, and any other from itself", async () => {
    expect((await visit(LESSON, site(""))).kept).toBeNull();
    expect((await visit(`${LESSON}?view=quick`, site(""))).kept).toBe(`http://localhost/learn/with/quick${LESSON.slice(6)}`);
    expect((await visit("/practice", site(""))).kept).toBeNull();
    expect((await visit("/practice?topic=2.1", site(""))).kept).toBe("http://localhost/practice/setup?topic=2.1");
  });

  it("shows no page remembered from before once the live course is switched off", async () => {
    expect((await visit(LESSON, site("off"))).kept).toBe(`http://localhost/learn/with/off${LESSON.slice(6)}`);
    expect((await visit("/revision-notes", site("off"))).kept).toBe("http://localhost/revision-notes/off");
    expect((await visit("/practice", site("off"))).kept).toBe("http://localhost/practice/setup");
    expect((await visit("/notes", site("off"))).kept).toBeNull();
    // A development copy remembers no pages, so it needs none of this.
    expect((await visit(LESSON, { ...site(""), NODE_ENV: "development" })).kept).toBeNull();
  });
});
