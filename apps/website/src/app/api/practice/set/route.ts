import { course, explicitEdition, id, ids, practiceRoute } from "@/lib/course/practice/api";
import { makeSet } from "@/lib/course/practice/bank";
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
    explicitEdition,
  })
  .strict();

/** A new set of questions, without their answers. */
export const POST = practiceRoute(schema, (entry, input) => ({ body: makeSet(entry, input) }));
