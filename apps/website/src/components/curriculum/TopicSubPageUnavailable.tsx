import NotAvailableYet from "@/components/curriculum/NotAvailableYet";
import { loadTopicSubPage, type TopicRouteParams } from "@/lib/topic-sub-page";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

/** Shared by the topic sub-pages that have no published content. */
export async function topicSubPageMetadata(
  label: string,
  params: Promise<TopicRouteParams>,
): Promise<Metadata> {
  const { topicDoc } = await loadTopicSubPage(params);
  return {
    title: `${label} · ${topicDoc?.title ?? "Topic"} | r/alevel`,
    robots: { index: false, follow: true },
  };
}

export default async function TopicSubPageUnavailable({
  params,
  heading,
  body,
}: {
  params: Promise<TopicRouteParams>;
  /** Receives the topic ID, e.g. "2.1". */
  heading: (topicId: string) => string;
  body: string;
}) {
  const { topicDoc, chapterTitle, ...route } = await loadTopicSubPage(params);
  if (!topicDoc) notFound();

  return (
    <NotAvailableYet
      {...route}
      chapter={{ slug: route.chapter, title: chapterTitle }}
      topic={{ slug: topicDoc.slug, title: topicDoc.title, topicId: topicDoc.topicId }}
      heading={heading(topicDoc.topicId)}
      body={body}
    />
  );
}
