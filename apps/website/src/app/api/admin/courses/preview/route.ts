import { ContentError } from "@/lib/course/content/errors";
import { questionSchema } from "@/lib/course/content/schema";
import { courseStaffRoute } from "@/lib/course/content/staff";
import { getItem, listItems, plannedCourse } from "@/lib/course/content/store";
import { revisionOf, type QuestionBody } from "@/lib/course/content/types";
import type { CourseKey } from "@/lib/course/ids";
import { respondTo } from "@/lib/course/practice/bank";
import type { Question } from "@/lib/course/questions/types";
import { z } from "zod";

const schema = z
  .object({
    course: z.string().max(100),
    topicId: z.string().max(16),
    ref: z.string().max(64),
    /** 0 is the unfinished draft. */
    revision: z.number().int().min(0),
    answer: z.object({ choice: z.string().max(4).optional(), text: z.string().max(80).optional(), unit: z.string().max(12).optional() }).strict(),
  })
  .strict();

/** Marks an answer against any revision, or a finished draft, exactly as a student would see it. Nothing is saved. */
export const POST = courseStaffRoute(schema, { routeKey: "preview" }, async (entry, { topicId, ref, revision, answer }) => {
  const course = entry.edition.key as CourseKey;
  const item = await getItem({ course, kind: "question", topicId, ref });
  const draft = revision === 0 ? questionSchema.safeParse(item?.draft?.body).data : undefined;
  const body = draft ?? (item && (revisionOf(item, revision)?.body as QuestionBody | undefined));
  const bank = plannedCourse(entry, await listItems(course)).banks.find((b) => b.topicId === topicId);
  if (!body || item?.topicId !== topicId || !bank) throw new ContentError(404, "That revision doesn’t exist.");
  const question = { ...body, id: ref, revision, course, topicId, review: { status: "unverified" } } as Question;
  return respondTo(entry, { bank, question }, { answer, submission: "preview", seen: [], current: [] }, []);
});
