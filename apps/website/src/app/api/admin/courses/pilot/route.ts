import { courseStaffRoute } from "@/lib/course/content/staff";
import { pilotActionSchema } from "@/lib/course/pilot-study";
import { runPilotAction } from "@/lib/course/pilot-study-server";

/** Records what volunteers did in the student test. Only a reviewer can record the decision. */
export const POST = courseStaffRoute(pilotActionSchema, { routeKey: "pilot" }, (entry, input, actor) => runPilotAction(entry, actor, input));
