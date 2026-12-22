// Whether anything may leave this machine for the analytics provider. One
// rule for the browser and the server, covering identify, capture, exception
// reports and session replay alike: when this says no, the provider is never
// started. Client-safe and pure.
//
// next.config.mjs repeats the rule in plain JavaScript, because it can't
// import this file. A test keeps the two the same.

export type AnalyticsEnv = {
  NODE_ENV?: string;
  NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?: string;
  /** A developer's own choice to report from a local build. Only "true" counts. */
  NEXT_PUBLIC_ENABLE_DEV_ANALYTICS?: string;
  /** The pilot switch. Server only. */
  PHYSICS_9702_PILOT?: string;
  /** Set by next.config.mjs from the pilot switch, so the browser knows too. */
  NEXT_PUBLIC_PILOT_REHEARSAL?: string;
};

export type AnalyticsPolicy = {
  live: boolean;
  reason: "production" | "dev-opt-in" | "no-token" | "test" | "pilot-rehearsal" | "development";
};

/**
 * Each variable is read by name, because that is the only way a browser build
 * gets one.
 */
const fromProcess = (): AnalyticsEnv => ({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN,
  NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: process.env.NEXT_PUBLIC_ENABLE_DEV_ANALYTICS,
  PHYSICS_9702_PILOT: process.env.PHYSICS_9702_PILOT,
  NEXT_PUBLIC_PILOT_REHEARSAL: process.env.NEXT_PUBLIC_PILOT_REHEARSAL,
});

export function analyticsPolicy(env: AnalyticsEnv = fromProcess()): AnalyticsPolicy {
  if (env.NODE_ENV === "test") return { live: false, reason: "test" };
  if (!env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()) return { live: false, reason: "no-token" };
  if (env.NODE_ENV === "production") return { live: true, reason: "production" };
  // A rehearsal has real people in it. Nothing a developer set earlier may report them.
  if (env.PHYSICS_9702_PILOT || env.NEXT_PUBLIC_PILOT_REHEARSAL) return { live: false, reason: "pilot-rehearsal" };
  if (env.NEXT_PUBLIC_ENABLE_DEV_ANALYTICS === "true") return { live: true, reason: "dev-opt-in" };
  return { live: false, reason: "development" };
}
