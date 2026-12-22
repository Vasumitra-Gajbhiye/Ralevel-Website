import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Every server path that reports goes through getPostHogClient. These tests
// stand in for the provider, so nothing here can reach it.
const constructed = vi.hoisted(() => [] as { token: unknown; capture: ReturnType<typeof vi.fn>; identify: ReturnType<typeof vi.fn> }[]);
vi.mock("posthog-node", () => ({
  PostHog: class {
    capture = vi.fn();
    identify = vi.fn();
    constructor(token: unknown) {
      constructed.push({ token, capture: this.capture, identify: this.identify });
    }
  },
}));
vi.mock("server-only", () => ({}));

const userData = vi.hoisted(() => ({ existing: null as null | { _id: { toString(): string }; roles: string[]; name: string; email: string } }));
vi.mock("@/lib/data/user-data", () => ({ fetchUserDataByEmail: vi.fn(async () => userData.existing) }));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn(async () => undefined) }));
vi.mock("@/lib/syncClerkUserMetadata", () => ({ syncClerkUserMetadata: vi.fn(async () => undefined) }));
vi.mock("@/models/userData", () => ({
  default: { create: vi.fn(async (doc: { name: string; email: string }) => ({ _id: { toString: () => "u1" }, roles: [], ...doc })) },
}));

const PERSON = { email: "synthetic.student@example.invalid", name: "Synthetic Student" };
const returning = { _id: { toString: () => "u2" }, roles: [], ...PERSON };

async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value as string);
  return { server: await import("@/lib/posthog-server"), ensure: (await import("@/lib/ensureUserData")).ensureUserData };
}

const LOCAL = { NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: "phc_live_project", NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com" };

beforeEach(() => {
  constructed.length = 0;
  userData.existing = null;
});
afterEach(() => vi.unstubAllEnvs());

describe("signing in on a local build that has the live project token", () => {
  it("never builds the provider client for a new account", async () => {
    const { ensure } = await load(LOCAL);
    await ensure({ ...PERSON, clerkUserId: "user_1" });
    expect(constructed).toEqual([]);
  });

  it("never builds it for a returning account or a tracked sign-in", async () => {
    const { ensure } = await load(LOCAL);
    userData.existing = returning;
    await ensure({ ...PERSON, trackSignIn: true, provider: "clerk" });
    expect(constructed).toEqual([]);
  });

  it("stays silent in a pilot rehearsal even with developer reporting switched on", async () => {
    const { ensure } = await load({ ...LOCAL, PHYSICS_9702_PILOT: "local", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" });
    await ensure(PERSON);
    userData.existing = returning;
    await ensure({ ...PERSON, trackSignIn: true });
    expect(constructed).toEqual([]);
  });

  it("stays silent when account lookup fails part way", async () => {
    const { ensure } = await load(LOCAL);
    const { fetchUserDataByEmail } = await import("@/lib/data/user-data");
    vi.mocked(fetchUserDataByEmail).mockRejectedValueOnce(new Error("database down"));
    await expect(ensure(PERSON)).rejects.toThrow("database down");
    expect(constructed).toEqual([]);
  });
});

describe("the stand-in transport", () => {
  it("holds what would have been sent under test, so a test can read it", async () => {
    const { server, ensure } = await load({ ...LOCAL, NODE_ENV: "test" });
    await ensure(PERSON);
    expect(server.heldAnalytics().map((call) => call.method)).toEqual(["identify", "capture"]);
    server.clearHeldAnalytics();
    expect(server.heldAnalytics()).toEqual([]);
  });

  it("keeps nothing in memory on a local build, where a real person may be signing in", async () => {
    const { server, ensure } = await load(LOCAL);
    await ensure(PERSON);
    expect(server.heldAnalytics()).toEqual([]);
  });

  it("keeps only the most recent calls", async () => {
    const { server } = await load({ ...LOCAL, NODE_ENV: "test" });
    const client = server.getPostHogClient();
    for (let i = 0; i < 260; i++) client.capture({ distinctId: "d", event: `e${i}` });
    const held = server.heldAnalytics();
    expect(held).toHaveLength(200);
    expect((held.at(-1)!.message as { event: string }).event).toBe("e259");
  });
});

describe("where reporting is allowed", () => {
  it("builds one client in production and reports the sign-in", async () => {
    const { server, ensure } = await load({ ...LOCAL, NODE_ENV: "production" });
    await ensure(PERSON);
    await ensure({ ...PERSON, trackSignIn: true });
    expect(constructed).toHaveLength(1);
    expect(constructed[0].token).toBe("phc_live_project");
    expect(constructed[0].capture).toHaveBeenCalledWith(expect.objectContaining({ event: "user_signed_in" }));
    expect(server.heldAnalytics()).toEqual([]);
  });

  it("builds a client for a developer who opted in outside a rehearsal", async () => {
    const { ensure } = await load({ ...LOCAL, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" });
    await ensure(PERSON);
    expect(constructed).toHaveLength(1);
  });

  it("builds nothing in production without a project token", async () => {
    const { ensure } = await load({ NODE_ENV: "production", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: "" });
    await ensure(PERSON);
    expect(constructed).toEqual([]);
  });
});
