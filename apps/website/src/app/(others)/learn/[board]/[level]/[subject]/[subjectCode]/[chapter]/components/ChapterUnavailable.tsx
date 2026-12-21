import NotAvailableYet from "@/components/curriculum/NotAvailableYet";
import { getSubjectTopics } from "@/lib/data/curriculum";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export type ChapterParams = {
  board: string;
  level: string;
  subject: string;
  subjectCode: string;
  chapter: string;
};

/** The chapter's published topics, or a 404 when it has none. */
export async function loadChapter(params: Promise<ChapterParams>) {
  const route = await params;
  const topics = await getSubjectTopics(route.board, route.level, route.subject, route.subjectCode);
  const inChapter = topics.filter((t) => t.chapterSlug === route.chapter);
  if (!inChapter.length) notFound();
  return { route, chapterTitle: inChapter[0].chapterTitle, topics: inChapter };
}

export async function chapterUnavailableMetadata(
  label: string,
  params: Promise<ChapterParams>,
): Promise<Metadata> {
  const route = await params;
  const topics = await getSubjectTopics(route.board, route.level, route.subject, route.subjectCode);
  const title = topics.find((t) => t.chapterSlug === route.chapter)?.chapterTitle ?? "Chapter";
  return { title: `${label} · ${title} | r/alevel`, robots: { index: false, follow: true } };
}

export default async function ChapterUnavailable({
  params,
  heading,
  body,
}: {
  params: Promise<ChapterParams>;
  heading: string;
  body: string;
}) {
  const { route, chapterTitle } = await loadChapter(params);
  return (
    <NotAvailableYet
      {...route}
      chapter={{ slug: route.chapter, title: chapterTitle }}
      heading={heading}
      body={body}
    />
  );
}
