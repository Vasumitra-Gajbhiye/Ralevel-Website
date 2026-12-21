import { RememberStudy } from "@/components/study/ResumeStudy";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import Link from "next/link";
import { hasFlashcards } from "@/lib/flashcards/public";
import { formatSubjectLabel } from "@/lib/curriculum-labels";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import {
  getTopicPageData,
  getTopicPathsForStaticParams,
} from "@/lib/data/curriculum";
import { topicPath } from "@/lib/curriculum-routes";

export const revalidate = 86400;

export async function generateStaticParams() {
  return getTopicPathsForStaticParams();
}

type Params = {
  board: string;
  level: string;
  subject: string;
  subjectCode: string;
  chapter: string;
  topic: string;
};

export default async function TopicPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { board, level, subject, subjectCode, chapter, topic } = await params;

  const { topicDoc, chapterTopics } = await getTopicPageData(
    board,
    level,
    subject,
    subjectCode,
    chapter,
    topic,
  );

  if (!topicDoc) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-semibold mb-4">Topic not found</h1>
        <p className="text-neutral-600">
          The requested topic could not be found.
        </p>
      </div>
    );
  }

  const index = chapterTopics.findIndex((t: any) => t.slug === topic);

  const prevTopic = index > 0 ? chapterTopics[index - 1] : null;
  const nextTopic =
    index < chapterTopics.length - 1 ? chapterTopics[index + 1] : null;

  return (
    <div className="max-w-3xl mx-auto px-6 pb-16 mt-12">
      <RememberStudy title={topicDoc.title} />
      <SubjectBreadcrumb
        className="my-4"
        board={board}
        level={level}
        subject={subject}
        subjectCode={subjectCode}
        chapter={{
          slug: chapter,
          title: chapterTopics[0]?.chapterTitle,
        }}
        currentPage={topicDoc.title}
      />

      <h1 className="text-3xl font-semibold tracking-tight text-ink mb-6">
        {topicDoc.title}
      </h1>

      <div className="flex flex-wrap gap-3 text-sm font-medium text-sky-800">
        <Link
          className="rounded-xl bg-sky-50 px-4 py-3 hover:bg-sky-100"
          href="/notes"
        >
          All revision notes
        </Link>
        {(await hasFlashcards(subject)) && (
          <Link
            className="rounded-xl bg-sky-50 px-4 py-3 hover:bg-sky-100"
            href={"/flashcards/" + subject}
          >
            {formatSubjectLabel(subject)} flashcards
          </Link>
        )}
        <Link
          className="rounded-xl bg-sky-50 px-4 py-3 hover:bg-sky-100"
          href="/mcq-practice"
        >
          Quick practice
        </Link>
      </div>

      <div className="mt-10">
        <MarkdownRenderer content={topicDoc.detailedNotesMarkdown} />
      </div>

      <div className="flex justify-between items-center mt-16 pt-8 border-t">
        {prevTopic ? (
          <Link
            href={topicPath(
              board,
              level,
              subject,
              subjectCode,
              chapter,
              prevTopic.slug,
            )}
            className="text-cyan-600 font-medium hover:underline"
          >
            ← {prevTopic.title}
          </Link>
        ) : (
          <div />
        )}

        {nextTopic && (
          <Link
            href={topicPath(
              board,
              level,
              subject,
              subjectCode,
              chapter,
              nextTopic.slug,
            )}
            className="text-cyan-600 font-medium hover:underline"
          >
            {nextTopic.title} →
          </Link>
        )}
      </div>
    </div>
  );
}
