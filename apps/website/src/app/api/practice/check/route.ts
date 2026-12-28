import { account, course, explicitEdition, id, ids, practiceRoute, studentFor } from "@/lib/course/practice/api";
import { check } from "@/lib/course/practice/bank";
import { NUMBER_MAX } from "@/lib/course/practice/number";
import { recordAttempts } from "@/lib/course/practice/record";
import { studyNow } from "@/lib/study/clock-server";
import { resolveTimeZone } from "@/lib/study/settings";
import { z } from "zod";

const schema = z
  .object({
    course,
    id,
    revision: z.number().int().min(1).max(100000),
    answer: z
      .object({
        choice: z.string().max(4).optional(),
        text: z.string().max(NUMBER_MAX * 2).optional(),
        unit: z.string().max(12).optional(),
      })
      .strict(),
    submission: z.string().uuid(),
    /** Only to say whether a similar question is ready. */
    seen: ids,
    current: ids,
    explicitEdition,
    account,
    /** Where it was answered, for the account. */
    set: z.string().min(1).max(160).optional(),
    order: z.array(z.string().max(4)).max(6).optional(),
    hint: z.boolean().optional(),
    extra: z.boolean().optional(),
    timeZone: z.string().max(64).optional(),
  })
  .strict();

/**
 * Marks one answer. For a guest nothing is kept. For an account the first
 * answer is saved before any feedback goes back, so sending the same
 * submission again, or a second answer from another tab, returns the first.
 */
export const POST = practiceRoute(schema, async (entry, input) => {
  const result = check(entry, input);
  if (!result) return { status: 410, body: { error: "This question has been withdrawn" } };
  if (!result.valid) return { status: 422, body: result };
  if (!input.account || !input.set) return { body: result };

  try {
    const userId = await studentFor(input.account);
    if (!userId) return { body: { ...result, saved: false } };
    const { submission, set, id, revision, order, answer, hint = false, extra } = input;
    const now = await studyNow();
    const held = await recordAttempts(
      userId,
      entry,
      [{ submission, set, id, revision, order, answer, hint, extra, at: now.getTime() }],
      await resolveTimeZone(userId, input.timeZone),
    );
    const stored = held.get(submission);
    if (!stored) return { body: { ...result, saved: false } };
    if (stored.submission === submission) return { body: { ...result, saved: true } };
    const first = check(entry, { ...input, answer: stored.answer });
    if (!first?.valid) return { body: { ...result, saved: true } };
    const recorded = { submission: stored.submission, answer: stored.answer, hint: stored.hint, at: stored.at };
    return { body: { ...first, saved: true, recorded } };
  } catch (error) {
    // The student still gets their feedback. The device sends the answer again later.
    console.error("Saving a practice answer failed:", error);
    return { body: { ...result, saved: false } };
  }
}, { marking: true });
