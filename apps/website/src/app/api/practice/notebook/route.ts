import { account, course, explicitEdition, practiceRoute, studentFor } from "@/lib/course/practice/api";
import { accountNotebook, guestNotebook } from "@/lib/course/practice/notebook";
import { studyNow } from "@/lib/study/clock-server";
import { localDay } from "@/lib/study/days";
import { resolveTimeZone } from "@/lib/study/settings";
import { attemptFields } from "@/lib/study/sync-server";
import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const schema = z
  .object({
    course,
    account,
    /** A guest's own answers. Marked again here, and forgotten. */
    answers: z.array(z.object({ ...attemptFields, day }).strict()).max(500).optional(),
    today: day,
    timeZone: z.string().max(64).optional(),
    /** Include what the student answered. */
    detail: z.boolean().optional(),
    explicitEdition,
  })
  .strict();

/** The ideas a student has missed, and when to check each one again. */
export const POST = practiceRoute(schema, async (entry, input) => {
  const { detail, explicitEdition } = input;
  if (!input.account) {
    return { body: guestNotebook(entry, input.answers ?? [], { today: input.today, detail, explicitEdition }) };
  }
  const userId = await studentFor(input.account);
  if (!userId) return { status: 409, body: { error: "Signed in as someone else" } };
  const today = localDay(await studyNow(), await resolveTimeZone(userId, input.timeZone));
  return { body: await accountNotebook(userId, entry, { today, detail, explicitEdition }) };
});
