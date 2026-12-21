// Lesson sections a student saved, kept on this device only. A section is
// found by its ID, so renaming a heading never loses a bookmark.

import { isSectionId } from "./urls";

export type SavedSection = {
  /** Course key with exam years, e.g. "cambridge/physics/9702/2025-2027". */
  course: string;
  topicId: string;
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
  /** Section ID to its current title and address. */
  sections: Record<string, { title: string; href: string }>;
};

export const SAVED_KEY = "ralevel.savedSections";
/** Fired on the window after a change, so components on one page stay in step. */
export const SAVED_EVENT = "ralevel:saved-sections";

const COURSE = /^[a-z-]+\/[a-z-]+\/[a-z0-9]+\/\d{4}-\d{4}$/;
const TOPIC = /^\d+(?:\.\d+)+$/;
const TEXT_MAX = 200;

const text = (value: unknown): value is string => typeof value === "string" && value.length <= TEXT_MAX;

function isSaved(value: unknown): value is SavedSection {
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

export function loadSaved(): SavedSection[] {
  try {
    return parseSaved(localStorage.getItem(SAVED_KEY));
  } catch {
    return [];
  }
}

/** Saves a section, or removes it when already saved. Newest first. */
export function toggleSaved(item: Omit<SavedSection, "at">): { saved: SavedSection[]; ok: boolean } {
  const current = loadSaved();
  const saved = current.some((s) => sameSection(s, item))
    ? current.filter((s) => !sameSection(s, item))
    : [{ ...item, at: Date.now() }, ...current];
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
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
