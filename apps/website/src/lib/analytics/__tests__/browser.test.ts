import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock("posthog-js", () => ({ default: posthog }));

const ROOT = path.resolve(__dirname, "../../../..");
const TOKEN = "phc_live_project";

afterEach(() => {
  vi.unstubAllEnvs();
  posthog.init.mockReset();
});

/** Loads the browser start-up file as Next would, with this environment. */
async function start(env: Record<string, string>) {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  await import("../../../../instrumentation-client");
}

describe("starting the provider in the browser", () => {
  it("doesn't happen on a local build that has the live project token", async () => {
    await start({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN });
    expect(posthog.init).not.toHaveBeenCalled();
  });

  it("doesn't happen in a pilot rehearsal, even with developer reporting switched on", async () => {
    await start({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true", NEXT_PUBLIC_PILOT_REHEARSAL: "1" });
    expect(posthog.init).not.toHaveBeenCalled();
  });

  it("happens in production, through the site's own address", async () => {
    await start({ NODE_ENV: "production", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN });
    expect(posthog.init).toHaveBeenCalledTimes(1);
    expect(posthog.init).toHaveBeenCalledWith(TOKEN, expect.objectContaining({ api_host: "/ingest" }));
  });

  it("happens for a developer who opted in outside a rehearsal", async () => {
    await start({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" });
    expect(posthog.init).toHaveBeenCalledTimes(1);
  });
});

type Config = {
  env?: Record<string, string>;
  rewrites: () => Promise<{ afterFiles?: { source: string; destination: string }[] }>;
  allowedDevOrigins?: string[];
};

async function config(env: Record<string, string>): Promise<Config> {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  // The file's address changes each time, so its top-level reads run again.
  const file = path.join(ROOT, "next.config.mjs");
  return (await import(/* @vite-ignore */ `${file}?env=${encodeURIComponent(JSON.stringify(env))}`)).default as Config;
}

/** Addresses on this site that lead to the provider. The others only name pages of the site. */
const provider = async (built: Config) => (await built.rewrites()).afterFiles ?? [];

describe("the site's own address for the provider", () => {
  const LOCAL = { NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN };

  it("leads nowhere on a local build", async () => {
    expect(await provider(await config(LOCAL))).toEqual([]);
  });

  it("leads nowhere in a pilot rehearsal, and tells the browser it is one", async () => {
    const built = await config({ ...LOCAL, PHYSICS_9702_PILOT: "local", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" });
    expect(await provider(built)).toEqual([]);
    expect(built.env?.NEXT_PUBLIC_PILOT_REHEARSAL).toBe("1");
  });

  it("leads to the provider in production and for a developer who opted in", async () => {
    for (const env of [{ ...LOCAL, NODE_ENV: "production" }, { ...LOCAL, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" }]) {
      const built = await config(env);
      expect((await provider(built)).map((r) => r.source)).toEqual(["/ingest/static/:path*", "/ingest/:path*"]);
      expect(built.env?.NEXT_PUBLIC_PILOT_REHEARSAL).toBe("");
    }
  });

  it("follows the same rule as the policy, for every combination", async () => {
    const { analyticsPolicy } = await import("../policy");
    const pick = <T,>(...values: T[]) => values;
    for (const NODE_ENV of pick("development", "production", "test")) {
      for (const token of pick("", TOKEN)) {
        for (const optIn of pick("", "true", "1")) {
          for (const pilot of pick("", "local", "typo")) {
            const env = { NODE_ENV, NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: token, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: optIn, PHYSICS_9702_PILOT: pilot };
            const built = await config(env);
            const open = (await provider(built)).length > 0;
            expect(open, JSON.stringify(env)).toBe(analyticsPolicy(env).live);
            // What the browser is told must lead it to the same answer.
            const browser = { ...env, PHYSICS_9702_PILOT: undefined, NEXT_PUBLIC_PILOT_REHEARSAL: built.env?.NEXT_PUBLIC_PILOT_REHEARSAL };
            expect(analyticsPolicy(browser).live, JSON.stringify(env)).toBe(open);
          }
        }
      }
    }
  });

  it("lets no other device on the network open the rehearsal unless that is asked for", async () => {
    expect((await config({ ...LOCAL, PHYSICS_9702_PILOT: "local" })).allowedDevOrigins).toBeUndefined();
    expect((await config({ ...LOCAL, PHYSICS_9702_PILOT: "local", PILOT_ALLOW_LAN: "1" })).allowedDevOrigins).toEqual(["192.168.*.*", "10.*.*.*"]);
    // Never outside a rehearsal, and never in production.
    expect((await config({ ...LOCAL, PILOT_ALLOW_LAN: "1" })).allowedDevOrigins).toBeUndefined();
    expect((await config({ ...LOCAL, NODE_ENV: "production", PHYSICS_9702_PILOT: "local", PILOT_ALLOW_LAN: "1" })).allowedDevOrigins).toBeUndefined();
  });
});

describe("one way in", () => {
  const sources = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" || entry.name === "__tests__" ? [] : sources(file);
      return /\.(ts|tsx|mjs)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [file] : [];
    });
  const files = [...sources(path.join(ROOT, "src")), path.join(ROOT, "instrumentation-client.ts")];
  const using = (pattern: RegExp) =>
    files.filter((file) => pattern.test(fs.readFileSync(file, "utf8"))).map((file) => path.relative(ROOT, file));

  it("only the server module builds the provider's server client", () => {
    expect(using(/from\s+["']posthog-node["']/)).toEqual(["src/lib/posthog-server.ts"]);
  });

  it("only sign-in, the account webhook and two submission forms use the server client, and no study code does", () => {
    // A new caller has to be added here on purpose, with what it sends reviewed.
    expect(using(/from\s+["']@\/lib\/posthog-server["']/).sort()).toEqual([
      "src/app/api/forms/[slug]/submit/route.ts",
      "src/app/api/resources/submit/route.ts",
      "src/app/api/webhooks/clerk/route.ts",
      "src/lib/ensureUserData.ts",
    ]);
    const study = using(/from\s+["'](posthog-js|posthog-node|@\/lib\/posthog-server)["']/).filter((file) =>
      /^src\/(lib\/(course|study|physics9702)|app\/api\/(practice|study|course)|components\/(practice|course|study))\//.test(file),
    );
    // The event helper reports only in production. The rehearsal check only looks at whether the provider started.
    expect(study.sort()).toEqual(["src/components/practice/RehearsalCheck.tsx", "src/lib/course/track.ts"]);
  });

  it("only the browser start-up file starts the provider in the browser", () => {
    expect(using(/posthog\s*\.\s*init\s*\(/)).toEqual(["instrumentation-client.ts"]);
  });

  it("nothing in the browser ties a person's identity to their study events", () => {
    const client = using(/from\s+["']posthog-js["']/);
    const identifying = client.filter((file) => /posthog\s*\.\s*(identify|alias|group)\s*\(/.test(fs.readFileSync(path.join(ROOT, file), "utf8")));
    expect(identifying).toEqual([]);
  });
});
