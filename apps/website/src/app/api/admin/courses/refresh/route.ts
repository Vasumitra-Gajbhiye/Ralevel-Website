import { courseTags } from "@/lib/course/cache";
import { courseStaffRoute } from "@/lib/course/content/staff";
import { expireDataTags } from "@/lib/data-cache";
import { z } from "zod";

const schema = z.object({ course: z.string().min(1).max(80) }).strict();

/**
 * Drops what this site remembers about a course's pages, so the next visit
 * reads the database again. For older topic records, which are written by
 * scripts outside the site and so can never do this themselves. It changes no
 * record. Reviewed lessons and questions refresh by themselves and never need it.
 */
export const POST = courseStaffRoute(schema, { routeKey: "refresh" }, async (entry) => {
  const tags = courseTags(entry.edition.key);
  expireDataTags(...tags);
  return { refreshed: tags };
});
