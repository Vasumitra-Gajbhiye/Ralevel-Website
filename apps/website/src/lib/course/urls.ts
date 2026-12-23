// Canonical URLs for course pages. Every course link is built here so that
// edition, view and section survive search, view switches, return links and
// bookmarks. Paths come from the existing /learn helpers, so old links keep
// working. Client-safe.

import { chapterPath, subjectPath, topicPath } from "@/lib/curriculum-routes";
import { isYears, sortBySyllabusId, type Years } from "./ids";
import type { CourseEntry } from "./registry";
import type { TopicRoute } from "./types";

export type LessonView = "full" | "quick";

/** Section IDs are lowercase words joined by single hyphens. */
const SECTION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isSectionId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 64 && SECTION_ID.test(value);
}

type UrlOptions = {
  /**
   * Keep `?syllabus=` even for the default edition, because the student
   * arrived on an explicit edition URL. Saved explicit URLs must never be
   * reinterpreted by a later default.
   */
  explicitEdition?: boolean;
};

function withQuery(path: string, params: [string, string | null][], section?: string | null) {
  const query = params
    .filter((pair): pair is [string, string] => pair[1] !== null)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  const hash = section && isSectionId(section) ? `#${section}` : "";
  return `${path}${query ? `?${query}` : ""}${hash}`;
}

const syllabusParam = (entry: CourseEntry, options: UrlOptions): [string, string | null] => [
  "syllabus",
  entry.isDefault && !options.explicitEdition ? null : entry.edition.years,
];

/**
 * The level segment of the course page: the one serving the earliest routed
 * topic, so adding additional-stage routes later never moves the course URL.
 */
function courseLevel(entry: CourseEntry): string | null {
  const [first] = sortBySyllabusId(entry.associations.routes, (route) => route.topicId);
  return first?.level ?? null;
}

export function routeFor(entry: CourseEntry, topicId: string): TopicRoute | null {
  return entry.associations.routes.find((route) => route.topicId === topicId) ?? null;
}

/** The level segment of the full A Level course, which lists AS content first. */
export const FULL_COURSE_LEVEL = "a-level";

export function courseUrl(
  entry: CourseEntry,
  { pathway = "as", ...options }: UrlOptions & { pathway?: "as" | "full" } = {},
): string | null {
  const own = courseLevel(entry);
  if (!own) return null;
  const level = pathway === "full" ? FULL_COURSE_LEVEL : own;
  const { board, subject, code } = entry.edition;
  return withQuery(subjectPath(board, level, subject, code), [syllabusParam(entry, options)]);
}

/** Null when the chapter has no routed topic, so no URL is invented. */
export function chapterUrl(entry: CourseEntry, chapterId: string, options: UrlOptions = {}) {
  const chapter = entry.edition.chapters.find((c) => c.id === chapterId);
  const route = chapter?.topics.map((t) => routeFor(entry, t.id)).find(Boolean);
  if (!route) return null;
  const { board, subject, code } = entry.edition;
  return withQuery(chapterPath(board, route.level, subject, code, route.chapterSlug), [
    syllabusParam(entry, options),
  ]);
}

/**
 * A lesson URL, e.g.
 * /learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion?view=quick#motion-graphs
 * Null when the topic has no route or the section is not part of the lesson.
 */
export function lessonUrl(
  entry: CourseEntry,
  topicId: string,
  {
    view = "full",
    section = null,
    page,
    ...options
  }: UrlOptions & { view?: LessonView; section?: string | null; /** One of the lesson's pages. See lessons/pages. */ page?: string } = {},
): string | null {
  const route = routeFor(entry, topicId);
  if (!route) return null;
  if (section !== null) {
    const plan = entry.associations.lessons.find((lesson) => lesson.topicId === topicId);
    if (!plan?.sections.some((s) => s.id === section)) return null;
  }
  const { board, subject, code } = entry.edition;
  return withQuery(
    topicPath(board, route.level, subject, code, route.chapterSlug, route.slug) + (page ? `/${page}` : ""),
    [syllabusParam(entry, options), ["view", view === "quick" ? "quick" : null]],
    section,
  );
}

export type ParsedLessonUrl = {
  board: string;
  level: string;
  subject: string;
  code: string;
  chapterSlug: string;
  slug: string;
  /** One page of the lesson, or null for the lesson itself. */
  page: string | null;
  /** Null when absent. Invalid values are reported, never coerced. */
  syllabus: Years | null;
  view: LessonView;
  section: string | null;
};

/**
 * Parses an internal lesson URL. Returns null for anything that is not a
 * same-site /learn lesson path, so it can validate return destinations.
 */
export function parseLessonUrl(href: string): ParsedLessonUrl | { error: "syllabus" } | null {
  let url: URL;
  try {
    url = new URL(href, "https://internal.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "https://internal.invalid") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 7 || parts.length > 8 || parts[0] !== "learn") return null;
  if (parts.some((part) => !/^[a-z0-9-]+$/.test(part))) return null;
  const [, board, level, subject, code, chapterSlug, slug, page = null] = parts;
  const rawSyllabus = url.searchParams.get("syllabus");
  if (rawSyllabus !== null && !isYears(rawSyllabus)) return { error: "syllabus" };
  const fragment = url.hash.slice(1);
  return {
    board,
    level,
    subject,
    code,
    chapterSlug,
    slug,
    page,
    syllabus: rawSyllabus,
    view: url.searchParams.get("view") === "quick" ? "quick" : "full",
    section: isSectionId(fragment) ? fragment : null,
  };
}

/** Finds the edition topic a parsed lesson URL points to. */
export function topicForParsedUrl(entry: CourseEntry, parsed: ParsedLessonUrl): string | null {
  const { board, subject, code } = entry.edition;
  if (parsed.board !== board || parsed.subject !== subject || parsed.code !== code) return null;
  const route = entry.associations.routes.find(
    (r) => r.level === parsed.level && r.chapterSlug === parsed.chapterSlug && r.slug === parsed.slug,
  );
  return route?.topicId ?? null;
}
