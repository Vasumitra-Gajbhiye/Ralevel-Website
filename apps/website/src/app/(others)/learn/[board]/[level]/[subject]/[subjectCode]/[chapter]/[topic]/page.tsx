import LessonFooter from "@/components/course/LessonFooter";
import LessonReader from "@/components/course/lesson/LessonReader";
import PracticeLink from "@/components/practice/PracticeLink";
import RememberLesson from "@/components/course/RememberLesson";
import TrackLesson from "@/components/course/TrackLesson";
import UnknownEdition from "@/components/course/UnknownEdition";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { sectionAnchors } from "@/lib/course/adapter";
import { readCourse, type CourseRoute } from "@/lib/course/catalogue";
import { liveCourse } from "@/lib/course/content/live";
import { sectionGoals } from "@/lib/course/lessons/types";
import { sectionChecks, summaries } from "@/lib/course/practice/bank";
import { setupHref } from "@/lib/course/practice/urls";
import { getLesson } from "@/lib/course/server";
import { FULL_COURSE_LEVEL, lessonUrl } from "@/lib/course/urls";
import { chapterInView, courseId, lessonNeighbours, publishedLessons } from "@/lib/course/view";
import { formatBoardLabel, formatLevelLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { subjectPath, topicPath } from "@/lib/curriculum-routes";
import { getGlossaryTerms, getTopicPageData, getTopicPathsForStaticParams } from "@/lib/data/curriculum";
import { hasFlashcards } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const revalidate = 86400;

export async function generateStaticParams() {
  return getTopicPathsForStaticParams();
}

type Props = {
  params: Promise<CourseRoute & { chapter: string; topic: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const route = await params;
  const { board, level, subject, subjectCode, chapter, topic } = route;
  const found = (await readCourse(route, searchParams))?.kind === "course";
  const { topicDoc } = await getTopicPageData(board, level, subject, subjectCode, chapter, topic);
  if (!found || !topicDoc) return { title: "Lesson not found | r/alevel", robots: { index: false } };
  const course = `${formatSubjectLabel(subject)} ${subjectCode}`;
  return {
    title: `${topicDoc.topicId} ${topicDoc.title} · ${course} notes | r/alevel`,
    description: `${topicDoc.title}: ${formatBoardLabel(board)} ${formatLevelLabel(level)} ${course} revision notes for topic ${topicDoc.topicId}.`,
    alternates: { canonical: topicPath(board, level, subject, subjectCode, chapter, topic) },
  };
}

export default async function TopicPage({ params, searchParams }: Props) {
  const route = await params;
  const { board, level, subject, subjectCode, chapter, topic } = route;
  const course = await readCourse(route, searchParams);
  if (!course) notFound();
  if (course.kind === "unknown-edition") return <UnknownEdition {...course} />;
  if (course.kind === "redirect") notFound();

  const { entry, explicitEdition } = course;
  // Read only for a course with exam years, so every other lesson stays static.
  const view = entry && (await searchParams).view === "quick" ? "quick" : "full";
  if (entry && level === FULL_COURSE_LEVEL) {
    // Each lesson has one address, at the level that teaches it.
    const match = entry.associations.routes.find((r) => r.chapterSlug === chapter && r.slug === topic);
    if (!match) notFound();
    redirect(lessonUrl(entry, match.topicId, { explicitEdition, view })!);
  }

  const { topicDoc, chapterTopics } = await getTopicPageData(board, level, subject, subjectCode, chapter, topic);
  if (!topicDoc) notFound();

  const { topicId } = topicDoc;
  const lesson = entry && (await getLesson(entry.edition.key, topicId))?.lesson;
  const live = entry && (await liveCourse(entry));
  const revision = live?.lessons.find((l) => l.topicId === topicId);
  const current = chapterInView(course.view, chapter)?.chapter;
  const id = courseId({ board, subject, code: subjectCode });

  const questions = live ? summaries(live, [topicId]) : [];
  const practice =
    live && questions.length
      ? { course: live.edition.key, topics: [topicId], explicitEdition }
      : null;

  const breadcrumb = (
    <SubjectBreadcrumb
      className="mb-5"
      board={board}
      level={level}
      subject={subject}
      subjectCode={subjectCode}
      subjectHref={course.view.href}
      chapter={{
        slug: chapter,
        title: current?.title ?? chapterTopics[0]?.chapterTitle,
        href: current?.href ?? undefined,
      }}
      currentPage={topicId}
    />
  );
  const footer = (
    <LessonFooter
      courseId={id}
      topicId={topicId}
      subject={subject}
      flashcards={await hasFlashcards(subject)}
      from={revision ? lessonUrl(live!, topicId, { explicitEdition, view })! : undefined}
      practice={practice && <PracticeLink {...practice} />}
      {...lessonNeighbours(course.view, topicId)}
    />
  );

  if (live && lesson && revision && current) {
    const href = (view: "full" | "quick") => lessonUrl(live, topicId, { explicitEdition, view })!;
    const terms = await getGlossaryTerms(board, level, subject, subjectCode);
    return (
      <LessonReader
        courseId={id}
        lesson={lesson}
        revision={revision}
        view={view}
        hrefs={{ full: href("full"), quick: href("quick") }}
        glossary={{
          href: subjectPath(board, level, subject, subjectCode) + "/glossary",
          terms: Object.fromEntries(terms.map(({ slug, term, definition }) => [slug, { term, definition }])),
        }}
        rail={{
          course: live.edition.key,
          topicId,
          chapter: `${current.id} ${current.title}`,
          courseTitle: course.view.title,
          courseHref: course.view.href,
          lessons: publishedLessons(current.topics),
          sections: lesson.sections.flatMap(({ id, title }) => {
            const written = revision.sections.find((r) => r.id === id);
            // Quick revision has no parts, so its list of sections has none either.
            return written ? [{ id, title, goals: view === "full" ? sectionGoals(written.blocks) : [] }] : [];
          }),
        }}
        breadcrumb={breadcrumb}
        footer={footer}
        checks={Object.fromEntries(revision.sections.map(({ id }) => [id, sectionChecks(live, topicId, id)]))}
        pool={Object.fromEntries(revision.sections.map(({ id }) => [id, questions.filter((q) => q.section === id).map((q) => q.id)]))}
        practiceHref={practice ? setupHref(practice) : undefined}
        explicitEdition={explicitEdition || undefined}
      />
    );
  }

  return (
    <div className="mx-auto mt-8 max-w-3xl px-5 pb-16 sm:px-6">
      <RememberLesson
        courseId={id}
        topicId={topicId}
        title={topicDoc.title}
        sections={Object.fromEntries((lesson?.sections ?? []).map((s) => [s.id, s.title]))}
      />
      <TrackLesson course={id} topic={topicId} view="full" />
      {breadcrumb}
      <h1 className="study-title">{topicDoc.title}</h1>
      <div className="mt-8">
        <MarkdownRenderer
          content={topicDoc.detailedNotesMarkdown}
          anchors={lesson ? sectionAnchors(lesson) : undefined}
        />
      </div>
      {footer}
    </div>
  );
}
