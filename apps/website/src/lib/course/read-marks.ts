// Lessons a student marked as read. The device keeps a working copy, one for
// guests and one for each account. Nothing is marked automatically, and nothing
// here is scored or counted.

import { keyFor, type Owner } from "@/lib/study/owner";
import { enqueue } from "@/lib/study/outbox";

export const READ_KEY = "ralevel.lessonsRead";
/** Fired on the window after a change, so components on one page stay in step. */
export const READ_EVENT = "ralevel:lessons-read";

/** Marked-read time by topic ID, for each course ID like "cambridge/physics/9702". */
export type ReadMarks = Record<string, Record<string, number>>;

const COURSE = /^[a-z-]+\/[a-z-]+\/[a-z0-9]+$/;
const TOPIC = /^\d+(?:\.\d+)+$/;

/** Stored text to marks. Anything malformed is dropped. */
export function parseMarks(raw: string | null): ReadMarks {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const marks: ReadMarks = {};
    for (const [course, topics] of Object.entries(value)) {
      if (!COURSE.test(course) || !topics || typeof topics !== "object" || Array.isArray(topics)) continue;
      const kept: [string, number][] = [];
      for (const [topicId, at] of Object.entries(topics)) {
        if (topicId.length <= 16 && TOPIC.test(topicId) && typeof at === "number" && Number.isFinite(at)) {
          kept.push([topicId, at]);
        }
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

/** Marks a lesson read, or takes the mark off again. */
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
