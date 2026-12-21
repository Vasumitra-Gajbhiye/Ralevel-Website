import "server-only";

import connectDB from "@/lib/mongodb";
import LessonReport from "@/models/lessonReport";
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
};

/** The newest reports for staff. Never cached. */
export async function getRecentReports(course: string, limit = 20): Promise<StoredReport[]> {
  await connectDB();
  const rows = await LessonReport.find({ course }).sort({ createdAt: -1 }).limit(limit).lean();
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
  }));
}
