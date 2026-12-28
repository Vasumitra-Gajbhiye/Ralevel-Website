import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { event: string; props?: Record<string, unknown>; at?: Date };
type Result = { event: string; timestamp?: Date; properties: Record<string, unknown> };
type InitOptions = { before_send: (result: Result | null) => Result | null };

const posthog = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  captureException: vi.fn(),
  exceptions: { buildProperties: vi.fn((error: unknown, how: object) => ({ error, ...how })), sendExceptionEvent: vi.fn() },
}));
vi.mock("posthog-js", () => ({ default: posthog }));

const ROOT = path.resolve(__dirname, "../../../..");
const TOKEN = "phc_live_project";
const LIVE = { NODE_ENV: "production", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN };

/** Just enough of a browser: a window that takes events, an address, a history and this tab's storage. */
function browser(href = "https://ralevel.com/", kept = new Map<string, string>()) {
  const location = new URL(href);
  const window = Object.assign(new EventTarget(), {
    onerror: null as unknown,
    onunhandledrejection: null as unknown,
    requestIdleCallback: (run: () => void) => setTimeout(run, 0),
  });
  const move = (_state: unknown, _title: string, to?: string | URL | null) => {
    if (to) location.href = new URL(to, location.href).href;
  };
  const history = { pushState: move, replaceState: move };
  const document = { readyState: "loading", visibilityState: "visible", title: "A page" };
  vi.stubGlobal("window", window);
  vi.stubGlobal("location", location);
  vi.stubGlobal("history", history);
  vi.stubGlobal("document", document);
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
  return { window, history, document, kept };
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-28T10:00:00Z") });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

/** Loads the browser start-up file as Next would, with this environment. */
async function start(env: Record<string, string>) {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  await import("../../../../instrumentation-client");
  return (await import("../browser")).default;
}

/** The page finishes loading, and the browser gets a quiet moment. */
async function loaded(page: ReturnType<typeof browser>) {
  page.window.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(10);
  await vi.dynamicImportSettled();
}

const sent = (): Sent[] => posthog.capture.mock.calls.map(([event, props, options]) => ({ event, props, at: options?.timestamp }));

describe("starting the provider in the browser", () => {
  it("doesn't happen on a local build that has the live project token", async () => {
    const page = browser();
    const analytics = await start({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN });
    analytics.capture("anything");
    await loaded(page);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("doesn't happen in a pilot rehearsal, even with developer reporting switched on", async () => {
    const page = browser();
    await start({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true", NEXT_PUBLIC_PILOT_REHEARSAL: "1" });
    await loaded(page);
    expect(posthog.init).not.toHaveBeenCalled();
  });

  it("happens in production, through the site's own address", async () => {
    const page = browser();
    const analytics = await start(LIVE);
    await loaded(page);
    expect(posthog.init).toHaveBeenCalledTimes(1);
    expect(posthog.init).toHaveBeenCalledWith(TOKEN, expect.objectContaining({ api_host: "/ingest", capture_exceptions: true }));
    expect(analytics.running()).toBe(true);
  });

  it("happens for a developer who opted in outside a rehearsal", async () => {
    const page = browser();
    await start({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: TOKEN, NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" });
    await loaded(page);
    expect(posthog.init).toHaveBeenCalledTimes(1);
  });

  it("waits for the page to load, but not for longer than five seconds", async () => {
    browser();
    await start(LIVE);
    await vi.advanceTimersByTimeAsync(4900);
    expect(posthog.init).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    await vi.dynamicImportSettled();
    expect(posthog.init).toHaveBeenCalledTimes(1);
  });
});

describe("what happens before the provider is here", () => {
  const T0 = new Date("2026-12-28T10:00:00Z");

  it("keeps an event with its own time and address, and passes later ones straight on", async () => {
    const page = browser("https://ralevel.com/blogs/one");
    const analytics = await start(LIVE);
    await vi.advanceTimersByTimeAsync(300);
    analytics.capture("blog_post_viewed", { slug: "one" });
    await vi.advanceTimersByTimeAsync(700);
    expect(posthog.capture).not.toHaveBeenCalled();
    await loaded(page);
    expect(sent()).toEqual([
      { event: "blog_post_viewed", props: { slug: "one", $current_url: "https://ralevel.com/blogs/one", $host: "ralevel.com", $pathname: "/blogs/one" }, at: new Date(+T0 + 300) },
    ]);
    analytics.capture("blog_page_changed", { page: 2 });
    expect(posthog.capture).toHaveBeenLastCalledWith("blog_page_changed", { page: 2 });
  });

  it("dates the provider's own first page view to when the page opened, and only that one", async () => {
    const page = browser();
    await start(LIVE);
    await vi.advanceTimersByTimeAsync(1500);
    await loaded(page);
    const { before_send } = posthog.init.mock.calls[0][1] as InitOptions;
    expect(before_send({ event: "$autocapture", properties: {} })).toEqual({ event: "$autocapture", properties: {} });
    expect(before_send({ event: "$pageview", timestamp: new Date(), properties: {} })?.timestamp).toEqual(T0);
    const later = new Date("2026-12-28T10:05:00Z");
    expect(before_send({ event: "$pageview", timestamp: later, properties: {} })?.timestamp).toBe(later);
  });

  it("counts a page the student had already left, with its campaign", async () => {
    const page = browser("https://ralevel.com/?utm_source=reddit&q=secret");
    await start(LIVE);
    await vi.advanceTimersByTimeAsync(400);
    page.history.pushState({}, "", "/notes?level=as");
    page.history.replaceState({}, "", "/notes?level=a2");
    page.document.title = "Another page";
    // The provider writes the title on screen over the one it is given.
    let title: unknown;
    posthog.capture.mockImplementationOnce((event) => {
      const { before_send } = posthog.init.mock.calls[0][1] as InitOptions;
      title = before_send({ event, properties: { title: document.title } })?.properties.title;
    });
    await loaded(page);
    expect(title).toBe("A page");
    expect(sent()).toEqual([
      { event: "$pageview", props: { $current_url: "https://ralevel.com/?utm_source=reddit&q=secret", $host: "ralevel.com", $pathname: "/", utm_source: "reddit", title: "A page" }, at: T0 },
    ]);
    // From here on the provider counts pages itself.
    page.history.pushState({}, "", "/resources");
    expect(posthog.capture).toHaveBeenCalledTimes(1);
  });

  it("leaves what a page had no time to report for the next page in the tab", async () => {
    const first = browser("https://ralevel.com/");
    const analytics = await start(LIVE);
    analytics.capture("resource_link_clicked", { slug: "physics" });
    first.window.dispatchEvent(new Event("pagehide"));
    expect(posthog.capture).not.toHaveBeenCalled();
    const next = browser("https://ralevel.com/notes", first.kept);
    await start(LIVE);
    await loaded(next);
    expect(sent().map(({ event, props }) => [event, props?.$pathname])).toEqual([
      ["resource_link_clicked", "/"],
      ["$pageview", "/"],
    ]);
    expect(first.kept.size).toBe(0);
  });

  it("reports an early error, and stops once the provider's own handler is in place", async () => {
    const page = browser();
    await start(LIVE);
    const early = new Error("early");
    page.window.dispatchEvent(Object.assign(new Event("error"), { error: early }));
    await loaded(page);
    expect(posthog.exceptions.sendExceptionEvent).toHaveBeenCalledTimes(1);
    expect(posthog.exceptions.buildProperties).toHaveBeenCalledWith(early, { handled: false });
    page.window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason: "between" }));
    expect(posthog.exceptions.sendExceptionEvent).toHaveBeenCalledTimes(2);
    page.window.onerror = Object.assign(() => {}, { __POSTHOG_INSTRUMENTED__: true });
    page.window.dispatchEvent(Object.assign(new Event("error"), { error: new Error("late") }));
    expect(posthog.exceptions.sendExceptionEvent).toHaveBeenCalledTimes(2);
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
  // Without the lines that are only comments. Read once, because there are over a thousand files.
  const code = new Map(files.map((file) => [path.relative(ROOT, file), fs.readFileSync(file, "utf8").replace(/^\s*\/\/.*$/gm, "")]));
  const using = (pattern: RegExp) => [...code].filter(([, text]) => pattern.test(text)).map(([file]) => file);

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
    const study = using(/from\s+["'](posthog-js|posthog-node|@\/lib\/analytics\/browser|@\/lib\/posthog-server)["']/).filter((file) =>
      /^src\/(lib\/(course|study|physics9702)|app\/api\/(practice|study|course)|components\/(practice|course|study))\//.test(file),
    );
    // The event helper reports only in production. The rehearsal check only looks at whether the provider started.
    expect(study.sort()).toEqual(["src/components/practice/RehearsalCheck.tsx", "src/lib/course/track.ts"]);
  });

  it("only the browser helper loads and starts the provider, and never as part of the page's own scripts", () => {
    expect(using(/["']posthog-js["']/)).toEqual(["src/lib/analytics/browser.ts"]);
    expect(using(/import\s+(?!type\b)[^;(]*from\s+["']posthog-js["']/)).toEqual([]);
    expect(using(/posthog\s*\.\s*init\s*\(/)).toEqual(["src/lib/analytics/browser.ts"]);
    expect(using(/startAnalytics\(\);/)).toEqual(["instrumentation-client.ts"]);
  });

  it("nothing in the browser ties a person's identity to their study events", () => {
    const client = using(/["'](posthog-js|@\/lib\/analytics\/browser)["']/);
    const identifying = client.filter((file) => /(posthog|analytics)\s*\.\s*(identify|alias|group)\s*\(/.test(code.get(file)!));
    expect(identifying).toEqual([]);
  });
});
