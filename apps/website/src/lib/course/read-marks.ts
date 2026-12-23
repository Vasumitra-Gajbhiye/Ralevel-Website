// What a student has ticked off: whole lessons, and the pages of a lesson that
// has them. The device keeps a working copy, one for guests and one for each
// account. Only the student's own press adds a tick, and it never says they can
// do what the page teaches. The one tick that follows by itself is a lesson's,
// when its last page is ticked.

import { keyFor, type Owner } from "@/lib/study/owner";
import { enqueue } from "@/lib/study/outbox";
import { isSectionId } from "./urls";

export const READ_KEY = "ralevel.lessonsRead";
export const PAGES_KEY = "ralevel.pagesDone";
/** Fired on the window after a change, so components on one page stay in step. */
export const READ_EVENT = "ralevel:lessons-read";

/** Marked-read time by topic ID, for each course ID like "cambridge/physics/9702". */
export type ReadMarks = Record<string, Record<string, number>>;

/** Ticked time by page ID, for each lesson of each course. */
export type PagesDone = Record<string, Record<string, Record<string, number>>>;

const COURSE = /^[a-z-]+\/[a-z-]+\/[a-z0-9]+$/;
const TOPIC = /^\d+(?:\.\d+)+$/;
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isTopic = (id: string) => id.length <= 16 && TOPIC.test(id);
const isTime = (at: unknown): at is number => typeof at === "number" && Number.isFinite(at);

/** Stored text to marks. Anything malformed is dropped. */
export function parseMarks(raw: string | null): ReadMarks {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!isObject(value)) return {};
    const marks: ReadMarks = {};
    for (const [course, topics] of Object.entries(value)) {
      if (!COURSE.test(course) || !isObject(topics)) continue;
      const kept: [string, number][] = [];
      for (const [topicId, at] of Object.entries(topics)) {
        if (isTopic(topicId) && isTime(at)) kept.push([topicId, at]);
      }
      if (kept.length) marks[course] = Object.fromEntries(kept);
    }
    return marks;
  } catch {
    return {};
  }
}

export function loadMarks(owner: Owner): ReadMarks {
  try {
    return parseMarks(localStorage.getItem(keyFor(READ_KEY, owner)));
  } catch {
    return {};
  }
}

/** Ticks a lesson, or takes the tick off again. */
export function toggleMark(owner: Owner, courseId: string, topicId: string): { marks: ReadMarks; ok: boolean } {
  const marks = loadMarks(owner);
  const { [topicId]: was, ...rest } = marks[courseId] ?? {};
  const topics = was === undefined ? { ...rest, [topicId]: Date.now() } : rest;
  const { [courseId]: _, ...others } = marks;
  const next = Object.keys(topics).length ? { ...others, [courseId]: topics } : others;
  enqueue(owner, { type: "read", course: courseId, topicId, read: was === undefined, at: Date.now() });
  try {
    localStorage.setItem(keyFor(READ_KEY, owner), JSON.stringify(next));
    return { marks: next, ok: true };
  } catch {
    return { marks: next, ok: false };
  }
}

/** Stored text to ticked pages. Anything malformed is dropped. */
export function parsePages(raw: string | null): PagesDone {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!isObject(value)) return {};
    const done: PagesDone = {};
    for (const [course, topics] of Object.entries(value)) {
      if (!COURSE.test(course) || !isObject(topics)) continue;
      for (const [topicId, pages] of Object.entries(topics)) {
        if (!isTopic(topicId) || !isObject(pages)) continue;
        const kept = Object.entries(pages).filter((entry): entry is [string, number] => isSectionId(entry[0]) && isTime(entry[1]));
        if (kept.length) (done[course] ??= {})[topicId] = Object.fromEntries(kept);
      }
    }
    return done;
  } catch {
    return {};
  }
}

export function loadPages(owner: Owner): PagesDone {
  try {
    return parsePages(localStorage.getItem(keyFor(PAGES_KEY, owner)));
  } catch {
    return {};
  }
}

/**
 * Ticks one page of a lesson, or takes the tick off. The lesson follows its
 * pages: ticked with the last of them, and not once one is taken off. `all` is
 * the pages the lesson has now. False when the browser wouldn't keep it.
 */
export function setPageDone(owner: Owner, courseId: string, topicId: string, page: string, done: boolean, all: readonly string[]): boolean {
  const held = loadPages(owner);
  const now = Date.now();
  const { [page]: was, ...others } = held[courseId]?.[topicId] ?? {};
  const pages = done ? { ...others, [page]: was ?? now } : others;
  enqueue(owner, { type: "page", course: courseId, topicId, page, done, at: now });
  try {
    localStorage.setItem(keyFor(PAGES_KEY, owner), JSON.stringify({ ...held, [courseId]: { ...held[courseId], [topicId]: pages } }));
  } catch {
    return false;
  }
  const lesson = Object.hasOwn(loadMarks(owner)[courseId] ?? {}, topicId);
  const finished = all.every((id) => Object.hasOwn(pages, id));
  if (done ? finished && !lesson : lesson) return toggleMark(owner, courseId, topicId).ok;
  return true;
}

/**
 * The page to carry on from: the one last open if it isn't ticked, otherwise
 * the next one that isn't, coming round to any left behind. Undefined when
 * every page is ticked.
 */
export function nextPage<T extends { id: string }>(pages: readonly T[], done: Readonly<Record<string, number>>, last?: string | null): T | undefined {
  const open = Math.max(0, pages.findIndex((page) => page.id === last));
  return [...pages.slice(open), ...pages.slice(0, open)].find((page) => !Object.hasOwn(done, page.id));
}

export type LateTick = { topicId: string; page?: string };

/**
 * What a press ticks, carried in the address it leads to until the browser can
 * keep it. No section ID has an equals sign, so it is never taken for a place.
 */
export const lateTick = ({ topicId, page }: LateTick) => `#done=${topicId}${page ? `/${page}` : ""}`;

export function parseLateTick(hash: string): LateTick | null {
  const [topicId, page, ...rest] = /^#done=(.+)$/.exec(hash)?.[1].split("/") ?? [];
  if (!topicId || !isTopic(topicId) || rest.length || (page !== undefined && !isSectionId(page))) return null;
  return page ? { topicId, page } : { topicId };
}
