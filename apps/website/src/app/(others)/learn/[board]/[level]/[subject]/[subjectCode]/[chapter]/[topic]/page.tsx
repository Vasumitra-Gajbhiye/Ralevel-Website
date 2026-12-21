import RememberLesson from "@/components/course/RememberLesson";
import UnknownEdition from "@/components/course/UnknownEdition";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { sectionAnchors } from "@/lib/course/adapter";
import { readCourse, type CourseRoute } from "@/lib/course/catalogue";
import { getLesson } from "@/lib/course/server";
import { FULL_COURSE_LEVEL, lessonUrl } from "@/lib/course/urls";
import { chapterInView, courseId } from "@/lib/course/view";
import { formatBoardLabel, formatLevelLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { topicPath } from "@/lib/curriculum-routes";
import { getTopicPageData, getTopicPathsForStaticParams } from "@/lib/data/curriculum";
import { hasFlashcards } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import Link from "next/link";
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
  if (entry && level === FULL_COURSE_LEVEL) {
    // Each lesson has one address, at the level that teaches it.
    const match = entry.associations.routes.find((r) => r.chapterSlug === chapter && r.slug === topic);
    if (!match) notFound();
    redirect(lessonUrl(entry, match.topicId, { explicitEdition })!);
  }

  const { topicDoc, chapterTopics } = await getTopicPageData(board, level, subject, subjectCode, chapter, topic);
  if (!topicDoc) notFound();

  const lesson = entry && (await getLesson(entry.edition.key, topicDoc.topicId))?.lesson;
  const index = chapterTopics.findIndex((t) => t.slug === topic);
  const [previous, next] = [chapterTopics[index - 1], chapterTopics[index + 1]].map(
    (t) =>
      t && {
        title: t.title,
        href:
          (entry && lessonUrl(entry, t.topicId, { explicitEdition })) ??
          topicPath(board, level, subject, subjectCode, chapter, t.slug),
      },
  );
  const current = chapterInView(course.view, chapter)?.chapter;

  return (
    <div className="mx-auto mt-8 max-w-3xl px-5 pb-16 sm:px-6">
      <RememberLesson
        courseId={courseId({ board, subject, code: subjectCode })}
        topicId={topicDoc.topicId}
        title={topicDoc.title}
        sections={Object.fromEntries((lesson?.sections ?? []).map((s) => [s.id, s.title]))}
      />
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
        currentPage={topicDoc.topicId}
      />

      <h1 className="study-title">{topicDoc.title}</h1>

      <div className="mt-8">
        <MarkdownRenderer
          content={topicDoc.detailedNotesMarkdown}
          anchors={lesson ? sectionAnchors(lesson) : undefined}
        />
      </div>

      {(await hasFlashcards(subject)) && (
        <Link
          className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline"
          href={"/flashcards/" + subject}
        >
          All {formatSubjectLabel(subject)} flashcards
        </Link>
      )}

      <nav
        aria-label="Lessons"
        className="mt-10 flex flex-wrap items-center justify-between gap-x-6 border-t border-slate-200 pt-4 font-medium text-sky-700"
      >
        {previous ? (
          <Link href={previous.href} className="flex min-h-11 items-center hover:underline">
            ← {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={next.href} className="ml-auto flex min-h-11 items-center hover:underline">
            {next.title} →
          </Link>
        )}
      </nav>
    </div>
  );
}
