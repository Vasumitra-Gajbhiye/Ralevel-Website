// Lesson pages and sections a student saved. The device keeps a working copy, one for
// guests and one for each account. A section is found by its ID, so renaming a
// heading never loses a bookmark.

import { keyFor, type Owner } from "@/lib/study/owner";
import { enqueue } from "@/lib/study/outbox";
import { isSectionId } from "./urls";

export type SavedSection = {
  /** Course key with exam years, e.g. "cambridge/physics/9702/2025-2027". */
  course: string;
  topicId: string;
  /** A section's ID, or a page's. No lesson uses one for both. */
  section: string;
  /** Lesson revision when saved. */
  revision: number;
  /** Titles when saved. Only shown when the current ones are not known. */
  title: string;
  lesson: string;
  at: number;
};

/** What the site has now for one lesson, for resolving saved sections. */
export type SavedLesson = {
  course: string;
  topicId: string;
  /** "2.1 Equations of motion" */
  title: string;
  subject: string;
  href: string;
  /** Section or page ID to its current title and address. */
  sections: Record<string, { title: string; href: string }>;
};

export const SAVED_KEY = "ralevel.savedSections";
/** Fired on the window after a change, so components on one page stay in step. */
export const SAVED_EVENT = "ralevel:saved-sections";

const COURSE = /^[a-z-]+\/[a-z-]+\/[a-z0-9]+\/\d{4}-\d{4}$/;
const TOPIC = /^\d+(?:\.\d+)+$/;
const TEXT_MAX = 200;

const text = (value: unknown): value is string => typeof value === "string" && value.length <= TEXT_MAX;

export function isSaved(value: unknown): value is SavedSection {
  const s = value as SavedSection | null;
  return (
    !!s &&
    typeof s.course === "string" &&
    COURSE.test(s.course) &&
    typeof s.topicId === "string" &&
    s.topicId.length <= 16 &&
    TOPIC.test(s.topicId) &&
    isSectionId(s.section) &&
    Number.isFinite(s.revision) &&
    Number.isFinite(s.at) &&
    text(s.title) &&
    text(s.lesson)
  );
}

export const sameSection = (
  a: Pick<SavedSection, "course" | "topicId" | "section">,
  b: Pick<SavedSection, "course" | "topicId" | "section">,
) => a.course === b.course && a.topicId === b.topicId && a.section === b.section;

/** Stored text to saved sections. Malformed and repeated entries are dropped. */
export function parseSaved(raw: string | null): SavedSection[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    const kept: SavedSection[] = [];
    for (const item of value) {
      if (!isSaved(item) || kept.some((k) => sameSection(k, item))) continue;
      const { course, topicId, section, revision, title, lesson, at } = item;
      kept.push({ course, topicId, section, revision, title, lesson, at });
    }
    return kept;
  } catch {
    return [];
  }
}

export function loadSaved(owner: Owner): SavedSection[] {
  try {
    return parseSaved(localStorage.getItem(keyFor(SAVED_KEY, owner)));
  } catch {
    return [];
  }
}

/** Saves a section, or removes it when already saved. Newest first. */
export function toggleSaved(owner: Owner, item: Omit<SavedSection, "at">): { saved: SavedSection[]; ok: boolean } {
  const current = loadSaved(owner);
  const now = Date.now();
  const had = current.some((s) => sameSection(s, item));
  const saved = had ? current.filter((s) => !sameSection(s, item)) : [{ ...item, at: now }, ...current];
  const { course, topicId, section, revision, title, lesson } = item;
  enqueue(owner, { type: "save", item: { course, topicId, section, revision, title, lesson, at: now }, saved: !had, at: now });
  try {
    localStorage.setItem(keyFor(SAVED_KEY, owner), JSON.stringify(saved));
    return { saved, ok: true };
  } catch {
    return { saved, ok: false };
  }
}

export type ResolvedSaved = {
  item: SavedSection;
  /** The section's current title, or the title it had when saved. */
  title: string;
  /** The lesson's current title. */
  lesson: string;
  href: string;
  subject: string;
  /** The section is gone from its lesson, so `href` opens the lesson. */
  removed: boolean;
};

/**
 * Saved sections with what the site has now. Sections of lessons the site
 * doesn't know are left out here, never deleted from storage.
 */
export function resolveSaved(saved: readonly SavedSection[], lessons: readonly SavedLesson[]): ResolvedSaved[] {
  return saved.flatMap((item) => {
    const lesson = lessons.find((l) => l.course === item.course && l.topicId === item.topicId);
    if (!lesson) return [];
    const current = Object.hasOwn(lesson.sections, item.section) ? lesson.sections[item.section] : null;
    return [
      {
        item,
        title: current?.title ?? item.title,
        lesson: lesson.title,
        href: current?.href ?? lesson.href,
        subject: lesson.subject,
        removed: !current,
      },
    ];
  });
}

/* ---------------------------- Opening the saved list ---------------------------- */

/** How many rows a saved list shows before "Show all". */
export const SAVED_SHOWN = 3;

export type SavedTarget = Pick<SavedSection, "course" | "topicId" | "section">;

const TARGET_KEY = "ralevel.savedTarget";
/** A request older than this was for an earlier visit. */
const TARGET_MAX_AGE_MS = 5 * 60 * 1000;

/**
 * Notes which section was just saved, so the dashboard can show that row. Kept
 * for this tab only and used once. It names a section, never an address.
 */
export function rememberTarget(owner: Owner, { course, topicId, section }: SavedTarget, now = Date.now()) {
  try {
    sessionStorage.setItem(keyFor(TARGET_KEY, owner), JSON.stringify({ course, topicId, section, at: now }));
  } catch {
    // Without it the dashboard shows the first saved section, which is the newest.
  }
}

/** Stored text to a request, or null if it is malformed or stale. */
export function parseTarget(raw: string | null, now = Date.now()): SavedTarget | null {
  try {
    const value = JSON.parse(raw ?? "null") as (SavedTarget & { at?: unknown }) | null;
    if (!value || !isSaved({ ...value, revision: 1, title: "", lesson: "" })) return null;
    const age = now - (value.at as number);
    if (!(age >= 0 && age <= TARGET_MAX_AGE_MS)) return null;
    return { course: value.course, topicId: value.topicId, section: value.section };
  } catch {
    return null;
  }
}

/** The section the student asked to see, once. Another owner's request is never read. */
export function takeTarget(owner: Owner, now = Date.now()): SavedTarget | null {
  try {
    const key = keyFor(TARGET_KEY, owner);
    const target = parseTarget(sessionStorage.getItem(key), now);
    sessionStorage.removeItem(key);
    return target;
  } catch {
    return null;
  }
}

export type SavedReveal = {
  /** Which list on the page, in the order they are drawn. */
  group: number;
  row: number;
  /** The row is past the ones a list shows at first. */
  expand: boolean;
};

/**
 * Where to take a student who opened their saved sections: the row they asked
 * for, or the first row there is when they asked for none or it has gone.
 * Null when nothing is saved.
 */
export function revealIn(groups: readonly (readonly ResolvedSaved[])[], target: SavedTarget | null): SavedReveal | null {
  if (target) {
    for (const [group, items] of groups.entries()) {
      const row = items.findIndex(({ item }) => sameSection(item, target));
      if (row >= 0) return { group, row, expand: row >= SAVED_SHOWN };
    }
  }
  const group = groups.findIndex((items) => items.length > 0);
  return group < 0 ? null : { group, row: 0, expand: false };
}
