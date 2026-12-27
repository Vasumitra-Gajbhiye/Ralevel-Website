import "server-only";
import { z } from "zod";
import connectDB from "@/lib/mongodb";
import CourseItem from "@/models/courseItem";
import { figureRefSchema } from "../content/figure";
import { itemId } from "../content/seeds";
import { getItem } from "../content/store";
import type { Item } from "../content/types";
import type { CourseKey } from "../ids";
import { resolveFigure } from "./references";
import { cleanFigure } from "./sanitize";

export const pictureRequest = figureRefSchema.extend({ use: z.enum(["notes", "question"]) });

export async function readPicture(course: CourseKey, ref: z.infer<typeof pictureRequest>, preview: boolean) {
  await connectDB();
  // Only staff can read unapproved bodies. Like live.ts, read fresh approval
  // and withdrawal state and project only the requested student revision.
  const item = preview
    ? await getItem({ course, kind: "figure", topicId: "", ref: ref.id })
    : await CourseItem.findOne(
        { _id: itemId(course, "figure", ref.id, ""), course, kind: "figure", "approvals.revision": ref.revision },
        { kind: 1, ref: 1, approvals: 1, hidden: 1, revisions: { $elemMatch: { revision: ref.revision } } },
      ).lean<Item<"figure"> | null>();
  if (!item || item.kind !== "figure") return null;
  const record = resolveFigure(item as Item<"figure">, ref, preview);
  if (!record || record.source.use !== ref.use) return null;
  return { svg: cleanFigure(record.svg), desc: record.source.desc };
}
