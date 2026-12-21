import { course, explicitEdition, practiceRoute, ref } from "@/lib/course/practice/api";
import { lessonRefs, readQuestions } from "@/lib/course/practice/bank";
import { z } from "zod";

const schema = z
  .object({ course, topics: z.array(z.string().max(16)).max(40), refs: z.array(ref).min(1).max(60), explicitEdition })
  .strict();

/** The exact questions of a saved set. Says so when one has been withdrawn. */
export const POST = practiceRoute(schema, (entry, { refs, topics, explicitEdition }) => ({
  body: { questions: readQuestions(entry, refs), lessons: lessonRefs(entry, topics, explicitEdition) },
}));
