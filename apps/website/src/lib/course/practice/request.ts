import "server-only";

import { entriesFor, entryForUrl, type CourseEntry } from "../registry";
import { isSectionId } from "../urls";
import { practiceEntries } from "./bank";
import { DEFAULT_SIZE, MAX_REVIEW, SET_SIZES } from "./pick";
import { courseSlug, ORIGINS, type Origin } from "./urls";

export type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

export type PracticeRequest = {
  entry: CourseEntry;
  topics: string[];
  section?: string;
  count: number;
  repeats: boolean;
  /** Skills to check again. */
  review?: string[];
  early?: boolean;
  /** Where the set was started from, when the link said. */
  origin?: Origin;
  explicitEdition: boolean;
};

/**
 * What a practice address asks for. An unknown course, exam years or topic
 * gives null rather than something close to it.
 */
export function readPracticeParams(params: Params): PracticeRequest | null {
  const open = practiceEntries();
  const slug = one(params.course);
  // Only a course left out of the address may be assumed.
  const course = slug ? open.find((entry) => courseSlug(entry.edition.key) === slug) : open[0];
  if (!course || Array.isArray(params.course)) return null;
  const syllabus = Array.isArray(params.syllabus) ? params.syllabus.join() : params.syllabus;
  const entry = entryForUrl(course.edition, syllabus, entriesFor(course.edition).filter((e) => open.includes(e)));
  if (!entry) return null;
  const known = entry.edition.chapters.flatMap((chapter) => chapter.topics.map((topic) => topic.id));
  const topics = [...new Set((one(params.topic) ?? "").split(",").filter(Boolean))];
  if (topics.some((topic) => !known.includes(topic))) return null;
  const section = one(params.section);
  if (section !== undefined && !isSectionId(section)) return null;
  const review = [...new Set((one(params.review) ?? "").split(",").filter(Boolean))].slice(0, MAX_REVIEW);
  if (review.some((skill) => !isSectionId(skill))) return null;
  const size = Number(one(params.count));
  const origin = ORIGINS.find((o) => o === one(params.from));
  return {
    entry,
    topics,
    section,
    count: SET_SIZES.find((n) => n === size) ?? DEFAULT_SIZE,
    repeats: one(params.repeats) === "1",
    ...(review.length && { review, early: one(params.early) === "1" }),
    ...(origin && { origin }),
    explicitEdition: syllabus !== undefined,
  };
}
