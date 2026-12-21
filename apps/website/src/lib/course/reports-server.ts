import "server-only";

import connectDB from "@/lib/mongodb";
import LessonReport from "@/models/lessonReport";
import { ContentError } from "./content/errors";
import type { ReportCategory } from "./reports";

export type StoredReport = {
  id: string;
  course: string;
  topicId: string;
  section: string;
  question?: string;
  revision: number;
  view: "full" | "quick";
  category: ReportCategory;
  note: string;
  createdAt: Date;
  status: "open" | "fixed" | "dismissed";
  closed?: { by: string; at: Date; note: string };
};

/** Reports sent before staff could close them have no status, and are open. */
const OPEN = { status: { $nin: ["fixed", "dismissed"] } };

type Which = { open?: boolean; question?: string; section?: string; topicId?: string };

/** The newest reports for staff. Never cached. */
export async function listReports(course: string, { open = true, question, section, topicId }: Which = {}, limit = 100): Promise<StoredReport[]> {
  await connectDB();
  const rows = await LessonReport.find({
    course,
    ...(open ? OPEN : { status: { $in: ["fixed", "dismissed"] } }),
    ...(topicId && { topicId }),
    ...(question && { question }),
    ...(section && { section, question: { $exists: false } }),
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return rows.map((row) => ({
    id: row.publicId,
    course: row.course,
    topicId: row.topicId,
    section: row.section,
    question: row.question ?? undefined,
    revision: row.revision,
    view: row.view,
    category: row.category,
    note: row.note ?? "",
    createdAt: row.createdAt,
    status: row.status ?? "open",
    ...(row.closed && { closed: { by: row.closed.by?.name ?? "", at: row.closed.at, note: row.closed.note ?? "" } }),
  }));
}

/** Open reports by `kind/topic/ref`. */
export async function countOpenReports(course: string): Promise<Map<string, number>> {
  await connectDB();
  const rows = await LessonReport.aggregate<{ _id: { topicId: string; section: string; question?: string }; n: number }>([
    { $match: { course, ...OPEN } },
    { $group: { _id: { topicId: "$topicId", section: { $cond: ["$question", "", "$section"] }, question: "$question" }, n: { $sum: 1 } } },
  ]);
  return new Map(rows.map(({ _id: { topicId, section, question }, n }) => [question ? `question/${topicId}/${question}` : `section/${topicId}/${section}`, n]));
}

/** Closes a report, or opens it again. Only changes one that is still as the person saw it. */
export async function decideReport(
  course: string,
  id: string,
  by: { userId: string; name: string },
  { status, note }: { status: StoredReport["status"]; note: string },
) {
  await connectDB();
  const { matchedCount } = await LessonReport.updateOne(
    { course, publicId: id, ...(status === "open" ? { status: { $in: ["fixed", "dismissed"] } } : OPEN) },
    status === "open" ? { $set: { status }, $unset: { closed: 1 } } : { $set: { status, closed: { by, at: new Date(), note } } },
  );
  if (!matchedCount) throw new ContentError(409, "Someone else has already dealt with this report. Reload to see it.", "stale");
}
