import posthog from "posthog-js";

import { analyticsPolicy } from "@/lib/analytics/policy";
import { announceNavigation } from "@/lib/navigation/pending";

// Local builds and pilot rehearsals never start the provider, so nothing is
// captured, identified, recorded or reported as an error from them.
if (analyticsPolicy().live) {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
    api_host: "/ingest",
    ui_host: "https://eu.posthog.com",
    // Include the defaults option as required by PostHog
    defaults: "2026-01-30",
    // Enables capturing unhandled exceptions via Error Tracking
    capture_exceptions: true,
    // Turn on debug in development mode
    debug: process.env.NODE_ENV === "development",
  });
}

// Next calls this whenever the router starts to open a page. The loading bar and skeletons listen for it.
export const onRouterTransitionStart = announceNavigation;
