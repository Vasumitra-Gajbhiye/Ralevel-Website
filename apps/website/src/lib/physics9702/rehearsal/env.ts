// The environment a rehearsal runs in. Every command sets it the same way
// before loading any site code, so the site, the seed and the preflight can
// never disagree about which database or switches they mean.

import type { RehearsalTarget } from "./target";

/** What a rehearsal fixes, whatever the developer's own env files say. */
export function rehearsalEnv(target: RehearsalTarget): Record<string, string> {
  return {
    MONGODB_URI: target.uri,
    PHYSICS_9702_PILOT: "local",
    // A shared cache would mix this database with the development one.
    REDIS_ENABLED: "false",
    NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "false",
    // Next's and Clerk's own usage reports. Neither carries study data, and neither is needed.
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_CLERK_TELEMETRY_DISABLED: "1",
  };
}

/** Applies it to this process. Call before importing anything that connects to the database. */
export function applyRehearsalEnv(target: RehearsalTarget) {
  Object.assign(process.env, rehearsalEnv(target));
  // The pilot switch only works on a development build, and a script has no NODE_ENV of its own.
  (process.env as Record<string, string>).NODE_ENV = "development";
}
