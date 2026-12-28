import { after } from "next/server";

/*
 * Clears Cloudflare's copies of pages when content changes, and says which pages may be kept for hours.
 * docs/CLOUDFLARE.md, "Page cache". Does nothing without CLOUDFLARE_CACHE_PURGE_TOKEN.
 */

/**
 * Pages without lesson content whose every change goes through clearEdgePages(). Anything not listed is kept
 * for two minutes, so a new section is safe until someone checks it and adds it here.
 */
const LONG = /^\/($|(about|apply|blogs|mcq-practice|past-papers|resources|team|theory-practice)$|resources\/[^/]+$|blogs\/(?!v2$)[^/]+$|legal\/)/;

/**
 * Seconds after a change. One minute catches a page that was being built at the time. Six catches a page whose data came
 * through Redis: Next doesn't know what it is made from, so it is only built again when its own five minutes are up.
 */
const CLEAR_AFTER = [3, 60, 360, 900];
/** Cloudflare's free plan allows five clears a minute for the whole account, and a deploy needs some of them. */
const GAP = 30;
const RETRY_AFTER = [30, 60, 300, 1800];
/** A new server starts with pages from its build. After an hour each has been built again from today's content. */
const SETTLED_AFTER = 3600;

type State = { working: boolean; failures: number; lastTry: number; next: number | null; later: number[]; timer?: ReturnType<typeof setTimeout> };

// On globalThis because the proxy, the routes and instrumentation.ts are separate bundles in one process.
const KEY = Symbol.for("ralevel.edge-cache");
const store = globalThis as unknown as Record<symbol, State | undefined>;
const state = () => (store[KEY] ??= { working: false, failures: 0, lastTry: -Infinity, next: null, later: [] });

/** Whether Cloudflare may keep this page for hours: only while clearing is known to work. */
export function keepLong(pathname: string): boolean {
  return Boolean(process.env.CLOUDFLARE_CACHE_PURGE_TOKEN) && state().working && process.uptime() > SETTLED_AFTER && LONG.test(pathname);
}

/** Call after dropping the site's own cached copies. Returns at once and never throws: a save must not depend on Cloudflare. */
export function clearEdgePages(): void {
  if (!process.env.CLOUDFLARE_CACHE_PURGE_TOKEN) return;
  try {
    after(plan); // Next drops its own copies when the request finishes, so start counting from there.
  } catch {
    plan(); // Not in a request, such as when the server starts.
  }
}

function plan() {
  const s = state();
  const now = Date.now();
  const [first, ...later] = CLEAR_AFTER.map((seconds) => now + seconds * 1000);
  s.next = Math.min(s.next ?? Infinity, first);
  s.later = later; // Many changes in a row share these.
  wait(s);
}

function wait(s: State) {
  clearTimeout(s.timer);
  const due = Math.min(s.next ?? Infinity, ...s.later);
  if (due === Infinity) return;
  s.timer = setTimeout(() => void clear(s), Math.max(due, s.lastTry + GAP * 1000) - Date.now());
  s.timer.unref?.();
}

async function clear(s: State) {
  s.lastTry = Date.now();
  s.next = null;
  s.later = s.later.filter((at) => at > s.lastTry);
  const problem = await purge();
  s.working = !problem;
  if (problem) {
    const retry = RETRY_AFTER[Math.min(s.failures++, RETRY_AFTER.length - 1)];
    s.next = Math.min(s.next ?? Infinity, s.lastTry + retry * 1000);
    console.warn(`[edge-cache] Couldn't clear Cloudflare's copies of pages (${problem}). Trying again within ${retry}s.`);
  } else {
    s.failures = 0;
  }
  wait(s);
}

/** Null when it worked, otherwise what went wrong. */
async function purge(): Promise<string | null> {
  const { CLOUDFLARE_CACHE_PURGE_TOKEN: token, CLOUDFLARE_ZONE_ID: zone = "0e568e81f1b4b7072bbb687151b8516e", CLOUDFLARE_API = "https://api.cloudflare.com/client/v4" } = process.env;
  try {
    const res = await fetch(`${CLOUDFLARE_API}/zones/${zone}/purge_cache`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ tags: ["page"] }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await res.json().catch(() => null)) as { success?: boolean } | null;
    return res.ok && body?.success ? null : `HTTP ${res.status}`;
  } catch (error) {
    return error instanceof Error ? error.name : "no answer";
  }
}
