import { course, explicitEdition, id, ids, practiceRoute } from "@/lib/course/practice/api";
import { makeSimilar } from "@/lib/course/practice/bank";
import { z } from "zod";

const schema = z.object({ course, id, seen: ids, current: ids, explicitEdition }).strict();

/** One more question on the same idea. Empty when there isn't another. */
export const POST = practiceRoute(schema, (entry, input) => ({ body: makeSimilar(entry, input) }));
