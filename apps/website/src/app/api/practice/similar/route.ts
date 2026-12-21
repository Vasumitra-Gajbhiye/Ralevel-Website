import { account, course, explicitEdition, id, ids, practiceRoute, studentFor } from "@/lib/course/practice/api";
import { makeSimilar } from "@/lib/course/practice/bank";
import { withAccount } from "@/lib/course/practice/record";
import { z } from "zod";

const schema = z.object({ course, id, seen: ids, current: ids, explicitEdition, account }).strict();

/** One more question on the same idea. Empty when there isn't another. */
export const POST = practiceRoute(schema, async (entry, input) => {
  const seen = await withAccount(await studentFor(input.account), entry, input.seen);
  return { body: makeSimilar(entry, { ...input, seen: seen.filter((id) => !input.current.includes(id)) }) };
});
