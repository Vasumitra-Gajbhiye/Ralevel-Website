import NotAvailableYet from "@/components/curriculum/NotAvailableYet";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import { LinkList } from "@/components/study/Library";
import { chapterPath } from "@/lib/curriculum-routes";
import { getChapterCardTopics } from "@/lib/data/topic-cards";
import { hasFlashcards } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import Link from "next/link";
import { loadChapter, chapterUnavailableMetadata, type ChapterParams } from "../components/ChapterUnavailable";

export const revalidate = 86400;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

type Props = { params: Promise<ChapterParams> };

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  chapterUnavailableMetadata("Flashcards", params);

export default async function ChapterFlashcardsPage({ params }: Props) {
  const { route, chapterTitle } = await loadChapter(params);
  const { board, level, subject, subjectCode, chapter } = route;
  const chapterRef = { slug: chapter, title: chapterTitle };

  const withCards = await getChapterCardTopics(board, level, subject, subjectCode, chapter);

  if (!withCards.length) {
    const decks = await hasFlashcards(subject);
    return (
      <NotAvailableYet
        {...route}
        chapter={chapterRef}
        heading="No flashcards for this chapter yet"
        body="We haven’t published any. The notes for each lesson cover the same ideas."
      >
        {decks && (
          <p className="mt-4">
            <Link href={`/flashcards/${subject}`} className="font-medium text-sky-700 hover:underline">
              Browse flashcard decks
            </Link>
          </p>
        )}
      </NotAvailableYet>
    );
  }

  const items = withCards.map((t) => ({
    href: `${chapterPath(board, level, subject, subjectCode, chapter)}/flashcards/${t.slug}`,
    title: `${t.topicId} ${t.title}`,
    detail: `${t.cards} ${t.cards === 1 ? "card" : "cards"}`,
  }));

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
        <h1 className="study-title">Flashcards</h1>
        <p className="mb-6 mt-3 text-slate-600">Pick a lesson from {chapterTitle} to revise.</p>
        <LinkList items={items} />
      </div>
    </div>
  );
}
