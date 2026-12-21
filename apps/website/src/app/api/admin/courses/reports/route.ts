import { courseStaffRoute } from "@/lib/course/content/staff";
import { decideReport } from "@/lib/course/reports-server";
import { z } from "zod";

const base = { course: z.string().max(100), id: z.string().uuid() };
const note = z.string().trim().max(500);

const schema = z.discriminatedUnion("status", [
  z.object({ ...base, status: z.literal("fixed"), note: note.default("") }).strict(),
  z.object({ ...base, status: z.literal("dismissed"), note: note.min(1, "Say why nothing needs to change") }).strict(),
  z.object({ ...base, status: z.literal("open") }).strict(),
]);

/** Records what staff decided about a student's report. */
export const POST = courseStaffRoute(schema, { routeKey: "reports" }, async (entry, { id, status, ...rest }, { userId, name }) => {
  await decideReport(entry.edition.key, id, { userId, name }, { status, note: "note" in rest ? rest.note : "" });
});
