import type { RailProps } from "@/components/course/lesson/LessonRail";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import { readCourse, type CourseRoute } from "@/lib/course/catalogue";
import { liveCourse } from "@/lib/course/content/live";
import { lessonPages, type LessonPage, sectionPages } from "@/lib/course/lessons/pages";
import { sectionChecks, summaries } from "@/lib/course/practice/bank";
import { setupHref } from "@/lib/course/practice/urls";
import { placeOf } from "@/lib/course/questions/placed";
import { getLesson } from "@/lib/course/server";
import { FULL_COURSE_LEVEL, lessonUrl } from "@/lib/course/urls";
import { chapterInView, courseId, lessonNeighbours, publishedLessons } from "@/lib/course/view";
import { subjectPath } from "@/lib/curriculum-routes";
import { getGlossaryTerms, getTopicPageData } from "@/lib/data/curriculum";
import { notFound, redirect } from "next/navigation";

export type TopicParams = CourseRoute & { chapter: string; topic: string };
export type TopicSearch = Promise<Record<string, string | string[] | undefined>>;

/**
 * What a topic's own page and each page of its lesson both need. `written` is
 * null for older notes, which are one page. Null when the address names exam
 * years the site doesn't have: `unknown` then says what to show.
 */
export async function readTopic(route: TopicParams, searchParams: TopicSearch, page?: string) {
  const { board, level, subject, subjectCode, chapter, topic } = route;
  const course = await readCourse(route, searchParams);
  if (!course || course.kind === "redirect") notFound();
  if (course.kind === "unknown-edition") return { unknown: course };

  const { entry, explicitEdition } = course;
  // Read only for a course with exam years, so every other lesson stays static.
  const view = entry && !page && (await searchParams).view === "quick" ? ("quick" as const) : ("full" as const);
  if (entry && level === FULL_COURSE_LEVEL) {
    // Each lesson has one address, at the level that teaches it.
    const match = entry.associations.routes.find((r) => r.chapterSlug === chapter && r.slug === topic);
    if (!match) notFound();
    redirect(lessonUrl(entry, match.topicId, { explicitEdition, view, page })!);
  }

  const { topicDoc, chapterTopics } = await getTopicPageData(board, level, subject, subjectCode, chapter, topic);
  if (!topicDoc) notFound();
  const { topicId } = topicDoc;
  const lesson = entry && (await getLesson(entry.edition.key, topicId))?.lesson;
  const live = entry && (await liveCourse(entry));
  const revision = live?.lessons.find((l) => l.topicId === topicId);
  const current = chapterInView(course.view, chapter)?.chapter;
  const id = courseId({ board, subject, code: subjectCode });

  const rail: RailProps | null = current
    ? {
        courseId: id,
        topicId,
        chapter: `${current.id} ${current.title}`,
        courseTitle: course.view.title,
        courseHref: course.view.href,
        lessons: publishedLessons(current.topics),
      }
    : null;
  const breadcrumb = (pageTitle?: string) => (
    <SubjectBreadcrumb
      className="mb-5"
      board={board}
      level={level}
      subject={subject}
      subjectCode={subjectCode}
      subjectHref={course.view.href}
      chapter={{ slug: chapter, title: current?.title ?? chapterTopics[0]?.chapterTitle, href: current?.href ?? undefined }}
      topic={pageTitle && live ? { label: topicId, href: lessonUrl(live, topicId, { explicitEdition })! } : undefined}
      currentPage={pageTitle ?? topicId}
    />
  );
  const shared = { unknown: null, topicDoc, topicId, courseId: id, lesson, breadcrumb, rail, ...lessonNeighbours(course.view, topicId) };
  if (!live || !lesson || !revision || !rail) return { ...shared, written: null };

  const pages = lessonPages(revision, lesson.sections);
  const href = (to?: LessonPage | "quick") =>
    lessonUrl(live, topicId, { explicitEdition, ...(to === "quick" ? { view: to } : { page: to?.id }) })!;
  const questions = summaries(live, [topicId]);
  const practice = questions.length ? { course: live.edition.key, topics: [topicId], explicitEdition } : null;

  /** Each question placed in the lesson, with the page it is on and the block it follows there. */
  const checks = revision.sections.flatMap((section) => {
    const own = sectionPages(section, "");
    const ids = section.blocks.map((b) => b.id);
    return sectionChecks(live, topicId, section.id).map((check) => {
      const after = placeOf(check, section.revision ?? revision.revision, ids);
      // Without a place it ends the section, which is the end of its last page.
      const on = own.find((p) => after && p.blocks.some(({ block }) => block.id === after)) ?? own.find((p) => p.id === check.part) ?? own.at(-1)!;
      return { check, after, page: on.id };
    });
  });

  return {
    ...shared,
    written: {
      lesson,
      revision,
      view,
      explicitEdition,
      pages,
      href,
      hrefs: { full: href(), quick: href("quick") },
      checks,
      questions,
      practice,
      practiceHref: practice ? setupHref(practice) : undefined,
      rail: {
        ...rail,
        savedIn: live.edition.key,
        sections: [...Map.groupBy(pages, (p) => p.section)].map(([section, own]) => ({
          id: section,
          title: own[0].sectionTitle,
          pages: own.map((p) => ({ id: p.id, title: p.title, ...(p.scope && { scope: p.scope }), href: href(p) })),
        })),
      } satisfies RailProps,
      glossary: async () => ({
        href: subjectPath(board, level, subject, subjectCode) + "/glossary",
        terms: Object.fromEntries((await getGlossaryTerms(board, level, subject, subjectCode)).map(({ slug, term, definition }) => [slug, { term, definition }])),
      }),
    },
  };
}
