import { actionSchema, courseStaffRoute, runAction } from "@/lib/course/content/staff";

/** Writes, sends, reviews, hides or restores one lesson section or question. */
export const POST = courseStaffRoute(actionSchema, { routeKey: "items" }, async (entry, input, actor) => {
  const { version } = await runAction(entry, actor, input);
  return { version };
});
