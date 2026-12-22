// The environment a rehearsal runs in. Every command sets it the same way
// before loading any site code, so the site, the seed and the preflight can
// never disagree about which database or switches they mean.

import type { RehearsalTarget } from "./target";

export type RehearsalOptions = {
  /**
   * Let "Report an issue" store reports, each with a receipt kept in the
   * sender's browser so it can be withdrawn. Off unless asked for: a report
   * holds free text, and a guest has no account to remove it by.
   */
  reports?: boolean;
  /** Let people sign in. Off unless asked for: a trial's participants are guests. */
  accounts?: boolean;
};

/** What a rehearsal fixes, whatever the developer's own env files say. */
export function rehearsalEnv(target: RehearsalTarget, { reports = false, accounts = false }: RehearsalOptions = {}): Record<string, string> {
  return {
    MONGODB_URI: target.uri,
    PHYSICS_9702_PILOT: "local",
    // A shared cache would mix this database with the development one.
    REDIS_ENABLED: "false",
    NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "false",
    // Next's and Clerk's own usage reports. Neither carries study data, and neither is needed.
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_CLERK_TELEMETRY_DISABLED: "1",
    // Always set, so nothing in a developer's env files can turn either on by accident.
    PILOT_REPORTS: reports ? "receipts" : "off",
    PILOT_ACCOUNTS: accounts ? "on" : "off",
    // Anything that asks for a sign-in goes to this site's own pages, which a guest-only session closes.
    // Left unset, the sign-in service sends people to a page of its own that this site can't close.
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: "/sign-in",
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: "/sign-up",
  };
}

/** Applies it to this process. Call before importing anything that connects to the database. */
export function applyRehearsalEnv(target: RehearsalTarget, options: RehearsalOptions = {}) {
  Object.assign(process.env, rehearsalEnv(target, options));
  // The pilot switch only works on a development build, and a script has no NODE_ENV of its own.
  (process.env as Record<string, string>).NODE_ENV = "development";
}
