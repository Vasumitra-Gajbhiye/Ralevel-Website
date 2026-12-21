import { course, explicitEdition, id, ids, practiceRoute } from "@/lib/course/practice/api";
import { check } from "@/lib/course/practice/bank";
import { NUMBER_MAX } from "@/lib/course/practice/number";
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
  })
  .strict();

/**
 * Marks one answer. The result depends only on the answer and the revision, so
 * sending the same submission again always gives the same result.
 */
export const POST = practiceRoute(schema, (entry, input) => {
  const result = check(entry, input);
  if (!result) return { status: 410, body: { error: "This question has been withdrawn" } };
  return { status: result.valid ? 200 : 422, body: result };
});
