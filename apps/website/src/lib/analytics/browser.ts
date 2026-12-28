// The one way a page reports to the analytics provider.
//
// The provider's library is large, so it is fetched once the page has loaded,
// and not with the page. Until then this file keeps what happened, and hands it
// over with the time and the address it really had: page views, events and errors.
//
// When the policy says no, nothing is kept and the library is never fetched.

import type { PostHog } from "posthog-js";

import { analyticsPolicy } from "./policy";

type Props = Record<string, unknown>;
type Waiting = { event: string; props?: Props; at: number };

/** Fetch the library by now even if the page is still loading, so that a slow page still counts. */
const LATEST = 5000;
const MAX_WAITING = 50;
/** What a page left behind when it closed first, for the next page in this tab. */
const LEFT_KEY = "ralevel.analyticsWaiting";

let provider: PostHog | undefined;
let started = false;
let fetching = false;
let failed = false;
let waiting: Waiting[] = [];
let errors: unknown[] = [];
/** The page on screen, which the provider hasn't counted yet. */
let view: Waiting;

const place = (): Props => ({ $current_url: location.href, $host: location.host, $pathname: location.pathname });

function look(): Waiting {
  // The provider reads the campaign from the address when it starts, which may be on a later page.
  const campaign = [...new URLSearchParams(location.search)].filter(([key]) => /^utm_|clid$/.test(key));
  return { event: "$pageview", props: { ...place(), ...Object.fromEntries(campaign) }, at: Date.now() };
}

const keep = (entry: Waiting) => void (waiting = [...waiting, entry].slice(-MAX_WAITING));

/** The provider counts a page when the path changes. Until it is here, so does this. */
function moved() {
  if (provider || location.pathname === view.props?.$pathname) return;
  keep(view);
  view = look();
  if (failed) void fetchProvider();
}

function watchPages() {
  view = look();
  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method];
    history[method] = function (...args) {
      if (!provider) view.props = { ...view.props, title: document.title };
      original.apply(this, args);
      moved();
    };
  }
  window.addEventListener("popstate", moved);
  window.addEventListener("pagehide", () => {
    if (provider) return;
    try {
      sessionStorage.setItem(LEFT_KEY, JSON.stringify([...waiting, { ...view, props: { ...view.props, title: document.title } }]));
      waiting = [];
    } catch {
      /* Without storage there is nowhere to leave it. */
    }
  });
}

/** What the page before this one in the tab had no time to report. */
function pickUp() {
  try {
    const left = JSON.parse(sessionStorage.getItem(LEFT_KEY) ?? "[]") as Waiting[];
    sessionStorage.removeItem(LEFT_KEY);
    waiting = [...left, ...waiting];
  } catch {
    /* Nothing readable was left. */
  }
}

function reportError(posthog: PostHog, error: unknown) {
  const found = posthog.exceptions;
  if (found) found.sendExceptionEvent(found.buildProperties(error, { handled: false }));
}

/** The provider fetches its own error handler after it starts, so this one stays until that is in place. */
function watchErrors() {
  const taken = (handler: unknown) => !!(handler as { __POSTHOG_INSTRUMENTED__?: boolean } | null)?.__POSTHOG_INSTRUMENTED__;
  const report = (error: unknown) => {
    if (provider) reportError(provider, error);
    else if (errors.length < MAX_WAITING) errors.push(error);
  };
  window.addEventListener("error", (event) => {
    if (!taken(window.onerror)) report(event.error ?? event.message);
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (!taken(window.onunhandledrejection)) report(event);
  });
}

async function fetchProvider() {
  if (provider || fetching) return;
  fetching = true;
  failed = false;
  try {
    const { default: posthog } = await import("posthog-js");
    /** When the page on screen opened. The provider would say it opened now. */
    let opened: number | undefined;
    /** The title of a page already left. The provider would give it the title on screen now. */
    let title: unknown;
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
      api_host: "/ingest",
      ui_host: "https://eu.posthog.com",
      // Include the defaults option as required by PostHog
      defaults: "2026-01-30",
      // Enables capturing unhandled exceptions via Error Tracking
      capture_exceptions: true,
      // Turn on debug in development mode
      debug: process.env.NODE_ENV === "development",
      before_send: (result) => {
        if (result && title) result.properties.title = title;
        if (result && opened && result.event === "$pageview") {
          result.timestamp = new Date(opened);
          opened = undefined;
        }
        return result;
      },
    });
    provider = posthog;
    pickUp();
    for (const { event, props, at } of waiting) {
      title = event === "$pageview" && props?.title;
      posthog.capture(event, props, { timestamp: new Date(at) });
    }
    title = undefined;
    for (const error of errors) reportError(posthog, error);
    waiting = [];
    errors = [];
    // A page opened in the background is counted when it is first looked at.
    if (document.visibilityState === "visible") opened = view.at;
  } catch {
    // Reporting must never break a page. The next event or page tries again.
    failed = true;
  } finally {
    fetching = false;
  }
}

/** Called once, before the page becomes interactive (instrumentation-client.ts). */
export function startAnalytics() {
  if (started || !analyticsPolicy().live) return;
  started = true;
  watchPages();
  watchErrors();
  const soon = () => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => void fetchProvider(), { timeout: 2000 });
    else setTimeout(fetchProvider, 200);
  };
  if (document.readyState === "complete") soon();
  else window.addEventListener("load", soon, { once: true });
  setTimeout(fetchProvider, LATEST);
}

const analytics = {
  capture(event: string, props?: Props) {
    if (provider) provider.capture(event, props);
    else if (started) {
      keep({ event, props: { ...place(), ...props }, at: Date.now() });
      if (failed) void fetchProvider();
    }
  },
  captureException(error: unknown) {
    if (provider) provider.captureException(error);
    else if (started) errors.push(error);
  },
  /** Whether the provider is running in this page. */
  running: () => !!provider,
};

export default analytics;
