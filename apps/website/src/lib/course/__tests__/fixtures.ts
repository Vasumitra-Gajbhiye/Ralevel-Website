// Test helpers. Synthetic data only; nothing here implies academic approval.

import { PHYSICS_9702_2025_2027 } from "../editions/physics-9702-2025-2027";
import { findEntry, type CourseEntry } from "../registry";
import type { LegacyTopicRow, Review } from "../types";

export const KEY = "cambridge/physics/9702/2025-2027" as const;
export const entry = findEntry(KEY)!;

export const approved: Review = {
  status: "approved",
  reviewer: "Test reviewer",
  at: "2026-12-21",
  reference: "test",
};

/** One published legacy row per route, as the local database holds them. */
export const legacyRows: LegacyTopicRow[] = entry.associations.routes.map((route) => {
  const topic = PHYSICS_9702_2025_2027.chapters.flatMap((c) => c.topics).find((t) => t.id === route.topicId)!;
  return {
    board: "cambridge",
    level: route.level,
    subject: "physics",
    code: "9702",
    chapterSlug: route.chapterSlug,
    slug: route.slug,
    topicId: route.topicId,
    title: topic.title,
  };
});

/** The headings of the local 2.1 record, in order. */
export const LEGACY_2_1_MARKDOWN = [
  "## Equations of motion",
  "### Key Quantities",
  "Distance is a scalar.",
  "### Definitions and Relationships",
  "### Graphical Representation",
  "#### Determining Quantities from Graphs",
  "### Equations of Uniformly Accelerated Motion",
  "### Derivation of Equations",
  "### Free Fall",
  "### Experimental Determination of $g$",
  "### Motion in Perpendicular Directions",
].join("\n\n");

/**
 * The 2028–2030 edition shares every number with 2025–2027. Built from the
 * same data so tests can prove the two never exchange questions or cards.
 */
export function laterEdition(base: CourseEntry = entry): CourseEntry {
  return {
    ...base,
    isDefault: false,
    edition: {
      ...base.edition,
      key: "cambridge/physics/9702/2028-2030",
      years: "2028-2030",
    },
  };
}

/** A deep copy with every topic, chapter and section title changed. */
export function retitled(base: CourseEntry = entry): CourseEntry {
  return {
    ...base,
    edition: {
      ...base.edition,
      chapters: base.edition.chapters.map((chapter) => ({
        ...chapter,
        title: `Renamed ${chapter.title}`,
        topics: chapter.topics.map((topic) => ({ ...topic, title: `Renamed ${topic.title}` })),
      })),
    },
    associations: {
      ...base.associations,
      lessons: base.associations.lessons.map((lesson) => ({
        ...lesson,
        sections: lesson.sections.map((section) => ({ ...section, title: `Renamed ${section.title}` })),
      })),
    },
  };
}
