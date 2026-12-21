import {
  PHYSICS_9702_2025_2027,
  PHYSICS_9702_2025_2027_ASSOCIATIONS,
} from "./editions/physics-9702-2025-2027";
import type { BoardSlug, CourseKey, Years } from "./ids";
import type { Edition, EditionAssociations } from "./types";

export type CourseEntry = {
  edition: Edition;
  associations: EditionAssociations;
  /**
   * The edition that URLs without `?syllabus=` mean. Existing links were
   * written before editions existed, so exactly one edition per course must
   * be the default, and it never changes without a redirect plan.
   */
  isDefault: boolean;
};

export const COURSE_ENTRIES: readonly CourseEntry[] = [
  {
    edition: PHYSICS_9702_2025_2027,
    associations: PHYSICS_9702_2025_2027_ASSOCIATIONS,
    isDefault: true,
  },
];

/** Editions Cambridge has published that this site doesn't cover yet. */
const PLANNED: readonly (CourseRef & { years: Years; syllabusUrl: string })[] = [
  {
    board: "cambridge",
    subject: "physics",
    code: "9702",
    years: "2028-2030",
    syllabusUrl: "https://www.cambridgeinternational.org/Images/744626-2028-2030-syllabus.pdf",
  },
];

export const plannedEditions = (course: CourseRef) =>
  PLANNED.filter((e) => e.board === course.board && e.subject === course.subject && e.code === course.code);

export type CourseRef = { board: BoardSlug; subject: string; code: string };

const sameCourse = (edition: Edition, course: CourseRef) =>
  edition.board === course.board && edition.subject === course.subject && edition.code === course.code;

export function findEntry(
  key: CourseKey | string,
  entries: readonly CourseEntry[] = COURSE_ENTRIES,
): CourseEntry | null {
  return entries.find((entry) => entry.edition.key === key) ?? null;
}

/** Every edition of a course, oldest exam years first. */
export function entriesFor(course: CourseRef, entries: readonly CourseEntry[] = COURSE_ENTRIES) {
  return entries
    .filter((entry) => sameCourse(entry.edition, course))
    .sort((a, b) => a.edition.years.localeCompare(b.edition.years));
}

export function defaultEntry(course: CourseRef, entries: readonly CourseEntry[] = COURSE_ENTRIES) {
  return entriesFor(course, entries).find((entry) => entry.isDefault) ?? null;
}

/**
 * The edition a URL refers to. No `syllabus` means the default edition. An
 * unknown or malformed value returns null; callers must not guess another.
 */
export function entryForUrl(
  course: CourseRef,
  syllabus: string | null | undefined,
  entries: readonly CourseEntry[] = COURSE_ENTRIES,
): CourseEntry | null {
  if (syllabus === null || syllabus === undefined) return defaultEntry(course, entries);
  return entriesFor(course, entries).find((entry) => entry.edition.years === (syllabus as Years)) ?? null;
}
