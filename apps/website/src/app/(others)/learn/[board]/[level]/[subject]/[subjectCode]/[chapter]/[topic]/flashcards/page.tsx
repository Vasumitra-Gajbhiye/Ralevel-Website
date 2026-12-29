import NotAvailableYet, { PRIMARY_LINK } from "@/components/curriculum/NotAvailableYet";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import { topicSubPageMetadata } from "@/components/curriculum/TopicSubPageUnavailable";
import { chapterPath, topicPath } from "@/lib/curriculum-routes";
import { getChapterCardTopics } from "@/lib/data/topic-cards";
import { loadTopicSubPage, type TopicRouteParams } from "@/lib/topic-sub-page";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 86400;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

type Props = { params: Promise<TopicRouteParams> };

export const generateMetadata = ({ params }: Props) => topicSubPageMetadata("Flashcards", params);

export default async function TopicFlashcardsPage({ params }: Props) {
  const { topicDoc, chapterTitle, ...route } = await loadTopicSubPage(params);
  if (!topicDoc) notFound();

  const { board, level, subject, subjectCode, chapter } = route;
  const chapterRef = { slug: chapter, title: chapterTitle };
  const topicRef = { slug: topicDoc.slug, title: topicDoc.title, topicId: topicDoc.topicId };

  const withCards = await getChapterCardTopics(board, level, subject, subjectCode, chapter);
  const found = withCards.find((t) => t.slug === topicDoc.slug);

  if (!found) {
    return (
      <NotAvailableYet
        {...route}
        chapter={chapterRef}
        topic={topicRef}
        heading={`No flashcards for ${topicDoc.topicId} yet`}
        body="We haven’t published any for this lesson. The notes cover the same ideas."
      />
    );
  }

  const count = `${found.cards} ${found.cards === 1 ? "card" : "cards"}`;
  return (
    <div className="study-wrap py-10">
      <div className="max-w-3xl">
        <SubjectBreadcrumb
          className="mb-6"
          board={board}
          level={level}
          subject={subject}
          subjectCode={subjectCode}
          chapter={chapterRef}
          currentPage="Flashcards"
        />
        <h1 className="study-title">Flashcards for {topicDoc.topicId}</h1>
        <p className="mt-3 text-slate-600">
          {count} on {topicDoc.title}.
        </p>
        <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Link
            href={`${chapterPath(board, level, subject, subjectCode, chapter)}/flashcards/${topicDoc.slug}`}
            className={PRIMARY_LINK}
          >
            Study {count}
          </Link>
          <Link
            href={topicPath(board, level, subject, subjectCode, chapter, topicDoc.slug)}
            className="inline-flex min-h-12 items-center text-sm font-medium text-sky-700 hover:underline"
          >
            Read the notes
          </Link>
        </div>
      </div>
    </div>
  );
}
