// The last lesson opened in each course. The device keeps a working copy, one
// for guests and one for each account. Opening a lesson never counts as reading
// or understanding it.

import { keyFor, type Owner } from "@/lib/study/owner";
import { enqueue } from "@/lib/study/outbox";

export type Reading = {
  /** Lesson path, down to the page open in it, with any `?syllabus=` and `#section`. */
  path: string;
  /** "2.1 Equations of motion" */
  title: string;
  topicId: string;
  /** Title of the page or section last opened, when known. */
  section?: string;
  at: number;
};

export const READING_KEY = "ralevel.courseReading";
const PATHWAY_KEY = "ralevel.coursePathway";

const LESSON_PATH = /^\/learn(?:\/[a-z0-9-]+){6,7}(?:\?[\w%&=+.-]+)?(?:#[a-z0-9-]+)?$/;

export function isReading(value: unknown): value is Reading {
  const r = value as Reading | null;
  return (
    !!r &&
    typeof r.path === "string" &&
    LESSON_PATH.test(r.path) &&
    typeof r.title === "string" &&
    typeof r.topicId === "string" &&
    typeof r.at === "number" &&
    (r.section === undefined || typeof r.section === "string")
  );
}

/** Stored text to readings by course ID. Anything malformed is dropped. */
export function parseReadings(raw: string | null): Record<string, Reading> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, r]) => isReading(r)));
  } catch {
    return {};
  }
}

export function latestReading(readings: Record<string, Reading>): Reading | null {
  return Object.values(readings).sort((a, b) => b.at - a.at)[0] ?? null;
}

/** The lesson an address belongs to, without its page, view or section. */
export const lessonPathOf = (path: string) => path.split(/[?#]/)[0].split("/").slice(0, 8).join("/");

/** The page of a lesson that was open, or null when it was the lesson itself. */
export const pageOf = (path: string) => path.split(/[?#]/)[0].split("/")[8] ?? null;

/**
 * Where to carry on, from the lesson's link on the page being shown, which
 * keeps its own exam years. The saved place adds the page, view and section.
 */
export function resumeHref(lessonHref: string, place: string): string {
  const [path, query] = lessonHref.split("?");
  const page = pageOf(place);
  const params = [query, /[?&]view=quick\b/.test(place) && "view=quick"].filter(Boolean).join("&");
  return path + (page ? `/${page}` : "") + (params && `?${params}`) + (/#.*$/.exec(place)?.[0] ?? "");
}

export const readingLabel = (reading: Pick<Reading, "title" | "section">) =>
  reading.section ? `${reading.section} · ${reading.title}` : reading.title;

function load(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Lessons work without storage. */
  }
}

/** Fired on the window when an account's places arrive from another device. */
export const READING_EVENT = "ralevel:reading";

export const loadReadings = (owner: Owner) => parseReadings(load(keyFor(READING_KEY, owner)));

export function saveReading(owner: Owner, courseId: string, reading: Reading) {
  save(keyFor(READING_KEY, owner), { ...loadReadings(owner), [courseId]: reading });
  enqueue(owner, { type: "place", course: courseId, reading, at: reading.at });
}

export function forgetReading(owner: Owner, path: string) {
  const all = Object.entries(loadReadings(owner));
  for (const [course, reading] of all) {
    if (reading.path === path) enqueue(owner, { type: "place", course, reading: null, at: Date.now() });
  }
  save(keyFor(READING_KEY, owner), Object.fromEntries(all.filter(([, r]) => r.path !== path)));
}

/** The level a student chose for a course on this device. */
export function loadPathway(courseId: string): "as" | "full" | null {
  try {
    const value = JSON.parse(load(PATHWAY_KEY) ?? "{}")?.[courseId];
    return value === "as" || value === "full" ? value : null;
  } catch {
    return null;
  }
}

export function savePathway(courseId: string, pathway: "as" | "full") {
  let all: Record<string, unknown> = {};
  try {
    const value = JSON.parse(load(PATHWAY_KEY) ?? "{}");
    if (value && typeof value === "object" && !Array.isArray(value)) all = value;
  } catch {
    /* Start again from an empty choice. */
  }
  save(PATHWAY_KEY, { ...all, [courseId]: pathway });
}
