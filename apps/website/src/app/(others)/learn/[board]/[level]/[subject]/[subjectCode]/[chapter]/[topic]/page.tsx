import LessonFooter from "@/components/course/LessonFooter";
import LessonBar from "@/components/course/lesson/LessonBar";
import LessonFrame from "@/components/course/lesson/LessonFrame";
import LessonOverview from "@/components/course/lesson/LessonOverview";
import LessonQuick from "@/components/course/lesson/LessonQuick";
import RememberLesson from "@/components/course/RememberLesson";
import TrackLesson from "@/components/course/TrackLesson";
import UnknownEdition from "@/components/course/UnknownEdition";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import PracticeLink from "@/components/practice/PracticeLink";
import ActiveTime from "@/components/study/ActiveTime";
import { sectionAnchors } from "@/lib/course/adapter";
import type { AddressOptions } from "@/lib/course/address-options";
import { readCourse, withoutReviewed } from "@/lib/course/catalogue";
import { movedAnchors } from "@/lib/course/lessons/pages";
import { formatBoardLabel, formatLevelLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { topicPath } from "@/lib/curriculum-routes";
import { getTopicPageData, getTopicPathsForStaticParams } from "@/lib/data/curriculum";
import { hasFlashcards } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import { readTopic, type TopicParams } from "./read";

export const revalidate = 86400;

export async function generateStaticParams() {
  return withoutReviewed(await getTopicPathsForStaticParams());
}

/** `options` comes from the page's twin under /learn/with. */
type Props = { params: Promise<TopicParams>; options?: AddressOptions };

export async function generateMetadata({ params, options }: Props): Promise<Metadata> {
  const route = await params;
  const { board, level, subject, subjectCode, chapter, topic } = route;
  const read = await readCourse(route, options);
  const found = read?.kind === "course";
  const { topicDoc } = await getTopicPageData(board, level, subject, subjectCode, chapter, topic);
  if (!found || !topicDoc) return { title: "Lesson not found | r/alevel", robots: { index: false } };
  const course = `${formatSubjectLabel(subject)} ${subjectCode}`;
  const quick = read.entry && options?.view === "quick";
  return {
    title: `${quick ? "Revision notes · " : ""}${topicDoc.topicId} ${topicDoc.title} · ${course}${quick ? "" : " notes"} | r/alevel`,
    description: `${topicDoc.title}: ${formatBoardLabel(board)} ${formatLevelLabel(level)} ${course} revision notes for topic ${topicDoc.topicId}.`,
    alternates: { canonical: topicPath(board, level, subject, subjectCode, chapter, topic) },
  };
}

/** A topic: the list of its lesson's pages, that lesson in brief, or older notes. */
export default async function TopicPage({ params, options }: Props) {
  const route = await params;
  const { subject } = route;
  const read = await readTopic(route, options);
  if (read.unknown) return <UnknownEdition {...read.unknown} />;
  const { topicDoc, topicId, courseId, lesson, breadcrumb, rail, previous, next, written } = read;

  if (written) {
    const { revision, view, checks, questions, practice, pages, href, hrefs, practiceHref, explicitEdition } = written;
    const start = practice && <PracticeLink {...practice} />;
    const counted = (
      <>
        <TrackLesson course={courseId} topic={topicId} view={view} paged />
        <ActiveTime place="lesson" course={courseId} topic={topicId} />
      </>
    );
    if (view === "quick") {
      return (
        <>
          {counted}
          <LessonQuick
            lesson={written.lesson}
            revision={revision}
            hrefs={hrefs}
            rail={written.rail}
            glossary={await written.glossary()}
            breadcrumb={breadcrumb("Revision notes")}
            footer={start}
            pool={Object.fromEntries(revision.sections.map(({ id }) => [id, questions.filter((q) => q.section === id).map((q) => q.id)]))}
            practiceHref={practiceHref}
            explicitEdition={explicitEdition || undefined}
          />
        </>
      );
    }
    return (
      <>
        {counted}
        <LessonOverview
          title={written.lesson.title}
          opening={revision.opening}
          draft={revision.review.status !== "approved" || checks.some(({ check }) => !check.question.approved)}
          hrefs={hrefs}
          rail={written.rail}
          moved={movedAnchors(
            revision,
            Object.fromEntries(checks.map(({ check, page }) => [check.question.id, page])),
            (id) => href(pages.find((p) => p.id === id)),
          )}
          breadcrumb={breadcrumb()}
          practice={start}
          practiceHref={practiceHref}
          next={next}
        />
      </>
    );
  }

  const notes = (
    <>
      <RememberLesson
        courseId={courseId}
        topicId={topicId}
        title={topicDoc.title}
        sections={Object.fromEntries((lesson?.sections ?? []).map((s) => [s.id, s.title]))}
      />
      <TrackLesson course={courseId} topic={topicId} view="full" />
      {breadcrumb()}
      <h1 className="study-title">{topicDoc.title}</h1>
      {rail && (
        <div className="contents">
          <LessonBar rail={rail} />
        </div>
      )}
      <div className="mt-8 max-w-3xl">
        <MarkdownRenderer content={topicDoc.detailedNotesMarkdown} anchors={lesson ? sectionAnchors(lesson) : undefined} />
      </div>
      <LessonFooter courseId={courseId} topicId={topicId} subject={subject} flashcards={await hasFlashcards(subject)} previous={previous} next={next} />
    </>
  );
  return rail ? <LessonFrame rail={rail}>{notes}</LessonFrame> : <div className="mx-auto mt-8 max-w-3xl px-5 pb-16 sm:px-6">{notes}</div>;
}
