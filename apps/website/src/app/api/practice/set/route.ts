import { account, course, explicitEdition, id, ids, practiceRoute, studentFor } from "@/lib/course/practice/api";
import { makeSet } from "@/lib/course/practice/bank";
import { MAX_REVIEW } from "@/lib/course/practice/pick";
import { withAccount } from "@/lib/course/practice/record";
import { z } from "zod";

const schema = z
  .object({
    course,
    topics: z.array(z.string().regex(/^\d+(\.\d+)+$/).max(16)).min(1).max(40),
    section: id.optional(),
    count: z.number().int().min(1).max(20),
    seen: ids,
    repeats: z.boolean().optional(),
    like: ids.optional(),
    review: ids.max(MAX_REVIEW).optional(),
    early: z.boolean().optional(),
    account,
    explicitEdition,
  })
  .strict();

/** A new set of questions, without their answers. */
export const POST = practiceRoute(schema, async (entry, input) => {
  // Questions answered on the student's other devices aren't new either.
  const seen = await withAccount(await studentFor(input.account), entry, input.seen);
  return { body: makeSet(entry, { ...input, seen }) };
});
