// Display models for the course and chapter pages. Pure and client-safe, so
// the same page works from a verified edition or from published Topic records.

import { formatBoardLabel, formatLevelLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { chapterPath, topicPath } from "@/lib/curriculum-routes";
import type { CourseTree } from "./adapter";
import { sortBySyllabusId, yearsInclude, type Years } from "./ids";
import { plannedEditions, type CourseEntry } from "./registry";
import type { LegacyTopicRow } from "./types";
import { chapterUrl, courseUrl, lessonUrl, routeFor } from "./urls";

export type ViewTopic = {
  id: string;
  title: string;
  /** Null when no lesson is published. */
  href: string | null;
  /** Named sections with working anchors. */
  sections: { title: string; href: string }[];
  /** Has a lesson written for this edition, with questions and feedback. Older notes are only text. */
  interactive?: boolean;
};

export type ViewChapter = {
  id: string;
  title: string;
  slug: string | null;
  href: string | null;
  topics: ViewTopic[];
};

export type ViewStage = { id: string; label: string; chapters: ViewChapter[] };

export type CourseView = {
  /** Stable across editions and levels, e.g. "cambridge/physics/9702". */
  id: string;
  subject: string;
  code: string;
  title: string;
  boardLabel: string;
  levelLabel: string;
  href: string;
  stages: ViewStage[];
  lessons: number;
  topics: number;
  /** Null when the course has no verified edition to describe. */
  edition: {
    years: string;
    syllabusUrl: string;
    pathway: "as" | "full";
    pathways: { id: "as" | "full"; label: string; href: string }[];
    practicals: { paper: string; title: string }[];
    planned: { years: string; syllabusUrl: string }[];
  } | null;
};

export const courseId = (course: { board: string; subject: string; code: string }) =>
  `${course.board}/${course.subject}/${course.code}`;

/** "2025-2027" → "2025–2027", for reading. */
export const yearsLabel = (years: string) => years.replace("-", "–");

const PRACTICALS = {
  as: { paper: "Paper 3", title: "Advanced Practical Skills" },
  a2: { paper: "Paper 5", title: "Planning, Analysis and Evaluation" },
};

/** Section anchors that exist in the published lesson body, by topic. */
export type AnchoredSections = Readonly<Record<string, readonly { id: string; title: string }[]>>;

export function editionView(
  entry: CourseEntry,
  tree: CourseTree,
  anchored: AnchoredSections = {},
  { interactive = [], ...options }: { explicitEdition?: boolean; /** Topic IDs with a written lesson. */ interactive?: readonly string[] } = {},
): CourseView {
  const { board, subject, code, years, source } = entry.edition;
  const pathway = tree.pathway === "full" ? "full" : "as";
  const href = courseUrl(entry, { ...options, pathway })!;
  return {
    id: courseId({ board, subject, code }),
    subject,
    code,
    title: `${formatSubjectLabel(subject)} ${code}`,
    boardLabel: formatBoardLabel(board),
    levelLabel: pathway === "full" ? "A Level" : "AS Level",
    href,
    stages: tree.stages.map((stage) => ({
      id: stage.id,
      label: stage.label,
      chapters: stage.chapters.map((chapter) => {
        const available = chapter.topics.some((topic) => topic.lesson === "available");
        return {
          id: chapter.id,
          title: chapter.title,
          slug: chapter.topics.map((t) => routeFor(entry, t.id)).find(Boolean)?.chapterSlug ?? null,
          href: available ? chapterUrl(entry, chapter.id, options) : null,
          topics: chapter.topics.map((topic) => ({
            id: topic.id,
            title: topic.title,
            href: topic.lesson === "available" ? lessonUrl(entry, topic.id, options) : null,
            sections:
              topic.lesson === "available"
                ? (anchored[topic.id] ?? []).map((section) => ({
                    title: section.title,
                    href: lessonUrl(entry, topic.id, { ...options, section: section.id })!,
                  }))
                : [],
            ...(topic.lesson === "available" && interactive.includes(topic.id) ? { interactive: true } : {}),
          })),
        };
      }),
    })),
    lessons: tree.counts.lessons,
    topics: tree.counts.topics,
    edition: {
      years: yearsLabel(years),
      syllabusUrl: source.syllabusUrl,
      pathway,
      pathways: [
        { id: "as", label: "AS Level", href: courseUrl(entry, options)! },
        { id: "full", label: "Full A Level", href: courseUrl(entry, { ...options, pathway: "full" })! },
      ],
      practicals: pathway === "full" ? [PRACTICALS.as, PRACTICALS.a2] : [PRACTICALS.as],
      planned: plannedEditions({ board, subject, code }).map((e) => ({
        years: yearsLabel(e.years),
        syllabusUrl: e.syllabusUrl,
      })),
    },
  };
}

/** A course drawn only from published Topic records, for every other subject. */
export function publishedView(
  course: { board: string; level: string; subject: string; code: string; href: string },
  rows: readonly (Pick<LegacyTopicRow, "topicId" | "title" | "slug" | "chapterSlug"> & { chapterTitle: string })[],
): CourseView {
  const { board, level, subject, code } = course;
  const chapters: ViewChapter[] = [];
  for (const row of sortBySyllabusId(rows, (r) => r.topicId)) {
    let chapter = chapters.find((c) => c.slug === row.chapterSlug);
    if (!chapter) {
      chapter = {
        id: row.topicId.split(".")[0],
        title: row.chapterTitle,
        slug: row.chapterSlug,
        href: chapterPath(board, level, subject, code, row.chapterSlug),
        topics: [],
      };
      chapters.push(chapter);
    }
    chapter.topics.push({
      id: row.topicId,
      title: row.title,
      href: topicPath(board, level, subject, code, row.chapterSlug, row.slug),
      sections: [],
    });
  }
  return {
    id: courseId({ board, subject, code }),
    subject,
    code,
    title: `${formatSubjectLabel(subject)} ${code}`,
    boardLabel: formatBoardLabel(board),
    levelLabel: formatLevelLabel(level),
    href: course.href,
    stages: [{ id: level, label: formatLevelLabel(level), chapters }],
    lessons: rows.length,
    topics: rows.length,
    edition: null,
  };
}

export const viewChapters = (view: CourseView) => view.stages.flatMap((stage) => stage.chapters);

/** Topics with a published lesson, in order. */
export const publishedLessons = (topics: readonly ViewTopic[]) =>
  topics.flatMap(({ id, title, href }) => (href ? [{ id, title, href }] : []));

/** How many published lessons are written for the edition, and how many are older notes. */
export function lessonKinds(view: CourseView) {
  const lessons = viewChapters(view).flatMap((chapter) => chapter.topics.filter((topic) => topic.href));
  const interactive = lessons.filter((topic) => topic.interactive).length;
  return { interactive, older: lessons.length - interactive };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What is published, in a sentence. Older notes are never counted as interactive lessons. */
export function publishedLine(view: CourseView) {
  const { interactive, older } = lessonKinds(view);
  if (!interactive) {
    return view.lessons === view.topics
      ? `${view.lessons} lessons published.`
      : `Lessons published for ${view.lessons} of ${view.topics} syllabus topics.`;
  }
  const kinds = [plural(interactive, "interactive lesson"), ...(older ? [`older notes for ${plural(older, "topic")}`] : [])];
  return `Of ${plural(view.topics, "syllabus topic")}: ${kinds.join(", and ")}.`;
}

/** The published lessons either side of one, across chapters. */
export function lessonNeighbours(view: CourseView, topicId: string) {
  const lessons = publishedLessons(viewChapters(view).flatMap((chapter) => chapter.topics));
  const index = lessons.findIndex((lesson) => lesson.id === topicId);
  return index < 0 ? {} : { previous: lessons[index - 1], next: lessons[index + 1] };
}

/** The chapter at a route slug with its published neighbours. */
export function chapterInView(view: CourseView, slug: string) {
  const available = viewChapters(view).filter((c) => c.href);
  const index = available.findIndex((c) => c.slug === slug);
  if (index < 0) return null;
  return {
    chapter: available[index],
    previous: available[index - 1] ?? null,
    next: available[index + 1] ?? null,
  };
}

/* ------------------------------ Course choices ----------------------------- */

export type CourseSummary = {
  id: string;
  board: string;
  level: string;
  subject: string;
  code: string;
  title: string;
  boardLabel: string;
  levelLabel: string;
  lessons: number;
  href: string;
  /** The full A Level version, when a verified edition describes one. */
  fullHref: string | null;
  years: Years | null;
};

export type StudentSubject = { board: string | null; code: string; name: string; level: "AS" | "A Level" };

export type MatchedCourse = {
  course: CourseSummary;
  href: string;
  levelLabel: string;
  /** Set when the student's exam year is outside the edition. */
  otherYear: number | null;
};

/**
 * Courses matching the student's own subjects. Board and code must both
 * agree, so a shared subject name never sends anyone to another board.
 */
export function matchCourses(
  courses: readonly CourseSummary[],
  subjects: readonly StudentSubject[],
  examYear: (board: string) => number | null = () => null,
): { matched: MatchedCourse[]; unmatched: StudentSubject[] } {
  const matched: MatchedCourse[] = [];
  const unmatched: StudentSubject[] = [];
  for (const subject of subjects) {
    const same = courses.filter((c) => c.board === subject.board && c.code === subject.code);
    const course = same.find((c) => c.levelLabel.startsWith(subject.level)) ?? same[0];
    if (!course) {
      unmatched.push(subject);
      continue;
    }
    const full = subject.level === "A Level" && course.fullHref;
    const year = examYear(course.board);
    matched.push({
      course,
      href: full || course.href,
      levelLabel: full ? "A Level" : course.levelLabel,
      otherYear: course.years && year && !yearsInclude(course.years, year) ? year : null,
    });
  }
  return { matched, unmatched };
}

