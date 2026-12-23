// The part of a section a student last reached, kept beside the saved place.
// The saved place itself still names the section, so everything that already
// reads it carries on working. This only makes “Continue from” land nearer.
// It stays on the device: another device opens the section, which is the
// honest fallback. Reaching a part is never a sign that it was read.

import { keyFor, type Owner } from "@/lib/study/owner";
import type { SectionGoal } from "./lessons/types";

export type ReadingPart = { topicId: string; section: string; part: string; at: number };

export const PART_KEY = "ralevel.coursePart";
const ID = /^[a-z][a-z0-9-]{0,63}$/;

export function isReadingPart(value: unknown): value is ReadingPart {
  const p = value as ReadingPart | null;
  return (
    !!p &&
    typeof p === "object" &&
    typeof p.topicId === "string" &&
    p.topicId.length <= 32 &&
    typeof p.section === "string" &&
    ID.test(p.section) &&
    typeof p.part === "string" &&
    ID.test(p.part) &&
    typeof p.at === "number"
  );
}

/** Stored text to parts by course ID. Anything malformed is dropped. */
export function parseParts(raw: string | null): Record<string, ReadingPart> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, p]) => isReadingPart(p)));
  } catch {
    return {};
  }
}

/**
 * The part to continue from, or null to continue from the section. It is used
 * only when it belongs to the lesson and section the saved place names, and
 * the notes on screen still have a part with that ID. A part from an older
 * revision that has since gone falls back to its section.
 */
export function resumePart(
  saved: ReadingPart | undefined,
  place: { topicId: string; section: string },
  goals: readonly SectionGoal[],
): SectionGoal | null {
  if (!saved || saved.topicId !== place.topicId || saved.section !== place.section) return null;
  return goals.find((goal) => goal.id === saved.part) ?? null;
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const loadParts = (owner: Owner) => parseParts(read(keyFor(PART_KEY, owner)));

/** Remembers the part reached in a course, or forgets it when the student is above the first part. */
export function savePart(owner: Owner, courseId: string, part: ReadingPart | null) {
  const { [courseId]: _old, ...rest } = loadParts(owner);
  try {
    localStorage.setItem(keyFor(PART_KEY, owner), JSON.stringify(part ? { ...rest, [courseId]: part } : rest));
  } catch {
    /* Lessons work without storage. */
  }
}
