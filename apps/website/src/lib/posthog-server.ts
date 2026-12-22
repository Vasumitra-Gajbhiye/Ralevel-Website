import { analyticsPolicy } from "@/lib/analytics/policy";
import { PostHog } from "posthog-node";

// The only place the server reports from. Local builds, tests and pilot
// rehearsals get a stand-in that sends nothing, so a sign-in on a developer's
// machine can't put someone's email in the live project.

export type ServerAnalytics = Pick<PostHog, "capture" | "identify">;
type Held = { method: "capture" | "identify"; message: unknown };

const MAX_HELD = 200;
const held: Held[] = [];

function hold(method: Held["method"], message: unknown) {
  // Only tests read these. A local build may have a real person signing in, so it keeps nothing.
  if (process.env.NODE_ENV !== "test") return;
  held.push({ method, message });
  if (held.length > MAX_HELD) held.shift();
}

const standIn: ServerAnalytics = {
  capture: (message) => hold("capture", message),
  identify: (message) => hold("identify", message),
};

let posthogClient: PostHog | null = null;

export function getPostHogClient(): ServerAnalytics {
  if (!analyticsPolicy().live) return standIn;
  if (!posthogClient) {
    posthogClient = new PostHog(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    });
  }
  return posthogClient;
}

/** What the stand-in was asked to send, oldest first. Tests only. */
export const heldAnalytics = (): readonly Held[] => [...held];

export function clearHeldAnalytics() {
  held.length = 0;
}
