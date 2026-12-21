import type { TopicRouteParams } from "@/lib/topic-sub-page";
import { topicSubPath } from "@/lib/curriculum-routes";
import { redirect } from "next/navigation";

export default async function TopicFlashcardSet({
  params,
}: {
  params: Promise<TopicRouteParams & { set: string }>;
}) {
  const { board, level, subject, subjectCode, chapter, topic } = await params;
  redirect(topicSubPath(board, level, subject, subjectCode, chapter, topic, "flashcards"));
}
