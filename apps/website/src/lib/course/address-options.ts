// What an address may ask for beyond the page itself: `?syllabus=` and, on a
// topic, `?view=quick`. A page that reads its query is built again for every
// visit, so the ordinary page never does. The proxy sends an address with one
// of these to a twin of the page under /learn/with, where the options are a
// part of the path, and each combination is remembered like any other page.
//
// The same twin is used while the course is switched off. A page remembered
// while it was on is then never looked at, however long it has been kept.
//
// Pure, with no lesson text, because the proxy loads it on every request.

import { courseSettings } from "./settings";

/** What a course page reads. */
export type AddressOptions = {
  /** Exam years as asked for. Undefined when the address has none. */
  syllabus?: string;
  view?: "quick";
};

/** Courses whose pages have options. Every other course ignores them. */
const COURSES = [courseSettings.pilot];
/** Exam years the site has. */
const YEARS: readonly string[] = [courseSettings.years];
/** Any other exam years. They all open the same page, so they share one copy. */
const UNKNOWN = "unknown";
const OFF = "off";

const TWINS = "/learn/with";
const NOTES_OFF = "/revision-notes/off";
const PRACTICE_SETUP = "/practice/setup";

/** Addresses beside a chapter, a topic and a lesson's page that are pages of their own, and have no options. */
export const PLAIN = {
  chapter: ["glossary"],
  topic: ["diagrams-explained", "flashcards", "practice", "solved-questions"],
  page: ["diagrams", "flashcards", "mcq-practice", "solved-questions", "theory-practice"],
} as const;

const has = (list: readonly string[], part: string | undefined) => part !== undefined && list.includes(part);

/** The course, chapter, topic or lesson page at an address, or null for anything else. */
function coursePage(pathname: string) {
  const [first, board, , subject, code, chapter, topic, page, ...more] = pathname.split("/").filter(Boolean);
  if (first !== "learn" || more.length) return null;
  if (!COURSES.some((c) => c.board === board && c.subject === subject && c.code === code)) return null;
  if (has(PLAIN.chapter, chapter) || has(PLAIN.topic, topic) || has(PLAIN.page, page)) return null;
  return { topic: topic !== undefined && page === undefined };
}

/**
 * Where the site keeps the page for an address, or null when it is kept at the
 * address itself. `query` says whether that page still needs the query.
 */
export function keptAt(pathname: string, params: URLSearchParams, off: boolean): { pathname: string; query: boolean } | null {
  // Not addresses of their own. There is no page at TWINS, so this answers 404.
  if (pathname.startsWith(`${TWINS}/`) || pathname === NOTES_OFF) return { pathname: TWINS, query: false };
  if (pathname === "/revision-notes") return off ? { pathname: NOTES_OFF, query: false } : null;
  if (pathname === "/practice") return off || params.size ? { pathname: PRACTICE_SETUP, query: true } : null;

  const page = coursePage(pathname);
  if (!page) return null;
  const twin = (options: string) => ({ pathname: TWINS + `/${options}` + pathname.slice("/learn".length), query: false });
  if (off) return twin(OFF);
  // Given twice, exam years are not ones the site has, and a view is not one either.
  const years = params.has("syllabus") ? params.getAll("syllabus").join() : null;
  const views = params.getAll("view");
  const options = [
    ...(years === null ? [] : [YEARS.includes(years) ? years : UNKNOWN]),
    ...(page.topic && views.length === 1 && views[0] === "quick" ? ["quick"] : []),
  ];
  return options.length ? twin(options.join("_")) : null;
}

/** Reads the part of the path that `keptAt` wrote. Null for anything it can't have written. */
export function readOptions(part: string): AddressOptions | null {
  if (part === OFF) return {};
  const words = part.split("_");
  const view = words.at(-1) === "quick" ? ("quick" as const) : undefined;
  const [syllabus, ...more] = view ? words.slice(0, -1) : words;
  if (more.length || (syllabus === undefined ? !view : ![...YEARS, UNKNOWN].includes(syllabus))) return null;
  return { ...(syllabus !== undefined && { syllabus }), ...(view && { view }) };
}
