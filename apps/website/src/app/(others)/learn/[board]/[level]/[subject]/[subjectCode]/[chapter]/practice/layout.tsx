import { pilotEntry } from "@/lib/course/pilot";
import { practiceHrefFor } from "@/lib/course/practice/bank";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

/**
 * These pages hold sample sets that don't belong to any one course. A course
 * with its own questions never shows them.
 */
export default async function ChapterPracticeLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ board: string; level: string; subject: string; subjectCode: string; chapter: string }>;
}) {
  const { board, subject, subjectCode: code, chapter } = await params;
  const entry = pilotEntry({ board, subject, code });
  if (entry) {
    const topics = entry.associations.routes.filter((r) => r.chapterSlug === chapter).map((r) => r.topicId);
    redirect((await practiceHrefFor({ board, subject, code }, topics)) ?? "/practice");
  }
  return children;
}
