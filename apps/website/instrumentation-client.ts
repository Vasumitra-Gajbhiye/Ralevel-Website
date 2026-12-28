import { startAnalytics } from "@/lib/analytics/browser";
import { announceNavigation } from "@/lib/navigation/pending";

// Local builds and pilot rehearsals never start the provider, so nothing is
// captured, identified, recorded or reported as an error from them.
startAnalytics();

// Next calls this whenever the router starts to open a page. The loading bar and skeletons listen for it.
export const onRouterTransitionStart = announceNavigation;
