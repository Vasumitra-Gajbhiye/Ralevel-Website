import { localPilotTools } from "@/lib/physics9702/pilot";
import { ContentError } from "@/lib/course/content/errors";
import type { CourseKey } from "@/lib/course/ids";
import { cancelJob, pauseDrafts, retryTask, startJob, startSchema } from "@/lib/course/content/drafts";
import { rehearse } from "@/lib/course/content/rehearsal";
import { courseStaffRoute } from "@/lib/course/content/staff";
import { z } from "zod";

const course = z.string().max(100);
const jobId = z.string().max(40);

const schema = z.discriminatedUnion("action", [
  startSchema.extend({ action: z.literal("start") }),
  z.object({ course, action: z.literal("pause"), reason: z.string().trim().max(200).default("") }).strict(),
  z.object({ course, action: z.literal("resume") }).strict(),
  z.object({ course, action: z.literal("cancel"), jobId }).strict(),
  z.object({ course, action: z.literal("retry"), jobId, taskId: z.string().max(8) }).strict(),
]);

/** Starts, pauses and stops AI drafting. Never approves anything. */
export const POST = courseStaffRoute(schema, { section: "course-review", routeKey: "drafts" }, async (entry, input, actor) => {
  if (!localPilotTools() || (input.action === "start" && !input.rehearsal)) {
    throw new ContentError(403, "Use the writing queue. Recorded rehearsals are only available in local development.");
  }
  switch (input.action) {
    case "start": {
      const { action: _, ...rest } = input;
      const job = await startJob(entry, actor, rest);
      if (job.rehearsal) await rehearse();
      return { id: job._id };
    }
    case "pause":
      return pauseDrafts(true, actor.name, input.reason);
    case "resume":
      return pauseDrafts(false, actor.name);
    case "cancel":
      await cancelJob(entry.edition.key, input.jobId);
      return;
    case "retry": {
      const job = await retryTask(entry.edition.key as CourseKey, input.jobId, input.taskId);
      if (job.rehearsal) await rehearse();
      return;
    }
  }
});
