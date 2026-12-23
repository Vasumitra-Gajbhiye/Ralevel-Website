import type { BoardSlug, CourseKey, Stage, Years } from "./ids";

/**
 * How far a record has been checked.
 * - `unverified`: carried over from legacy data or written without a source check.
 * - `source-checked`: transcribed and compared with the official source by the
 *   team, but not yet approved by a Physics reviewer. Never shown to students
 *   as verified.
 * - `approved`: a named reviewer approved this exact record. Needs a reference.
 */
export type Review =
  | { status: "unverified"; note?: string }
  | { status: "source-checked"; note?: string; source: string }
  | { status: "approved"; reviewer: string; at: string; reference: string };

export type SyllabusPoint = {
  /** The syllabus's own number, such as "2.1.3". Never reused across editions as a key. */
  id: string;
  /** Short paraphrase for staff and students. The official wording stays in the source. */
  summary: string;
};

export type SyllabusTopic = {
  /** Such as "2.1". */
  id: string;
  title: string;
  /** Empty until transcribed. `pointsReview` says whether the list is complete. */
  points: readonly SyllabusPoint[];
  pointsReview: Review;
};

export type SyllabusChapter = {
  /** Such as "2". */
  id: string;
  stage: Stage;
  title: string;
  topics: readonly SyllabusTopic[];
};

export type Edition = {
  key: CourseKey;
  board: BoardSlug;
  subject: string;
  code: string;
  years: Years;
  title: string;
  source: {
    syllabusUrl: string;
    updateUrl?: string;
    /** What was checked, e.g. "2025–2027 syllabus, version 2, with update notice". */
    version: string;
  };
  stages: readonly { id: Stage; label: string; papers: readonly string[] }[];
  chapters: readonly SyllabusChapter[];
  /** The order and titles of the chapter and topic list as a whole. */
  structureReview: Review;
  /** Whether students may select this edition. Unselectable editions stay staff-only. */
  selectable: boolean;
};

/** A section of a lesson, anchored by an ID that never changes with its title. */
export type LessonSection = {
  /** URL fragment, e.g. "motion-graphs". */
  id: string;
  title: string;
  /** Syllabus point IDs taught here, primary first. */
  points: readonly string[];
  /** Words students search for that the title and point summaries leave out. */
  searchTerms?: readonly string[];
  /** What a student can do after it, in a few words, to tell similar search results apart. */
  purpose?: string;
};

/** The lesson shape for one topic in one edition. */
export type LessonPlan = {
  topicId: string;
  sections: readonly LessonSection[];
  /** Where each syllabus point is taught, by point ID. */
  evidence?: Readonly<Record<string, PointEvidence>>;
  review: Review;
};

/** A published legacy Topic record, without its body. */
export type LegacyTopicRow = {
  board: string;
  level: string;
  subject: string;
  code: string;
  chapterSlug: string;
  slug: string;
  topicId: string;
  title: string;
};

/**
 * Explicit, reviewed association from an edition topic to its legacy record and
 * URL. The route slugs live here, not in titles, so a renamed topic keeps its
 * URL, saved links and attempts.
 */
export type TopicRoute = {
  topicId: string;
  /** The /learn level segment that serves this topic. */
  level: string;
  chapterSlug: string;
  slug: string;
  review: Review;
};

/** Legacy headings in a lesson body and the section each belongs to. */
export type HeadingAssociation = {
  topicId: string;
  /** Normalised heading text, as found in the legacy Markdown. */
  heading: string;
  /** Section ID, or null to record it as reviewed but intentionally unmapped. */
  section: string | null;
  review: Review;
};

/**
 * An approved flashcard outline frozen for this edition. Card tags only count
 * through a snapshot whose outline still has this exact revision, so a later
 * resubmission cannot silently re-point cards.
 */
export type OutlineSnapshot = {
  outlineId: string;
  revision: number;
  years: Years;
  sourceUrl: string;
  review: Review;
};

/** A question's claimed syllabus point. Accepted only for the same edition. */
export type QuestionMapping = {
  course: CourseKey;
  pointId: string;
  review: Review;
};

/** Which block of a lesson explains one syllabus point, and which shows it worked or drawn. A reviewer confirms both. */
export type PointEvidence = {
  section: string;
  explain: string;
  example: string;
  /** Words that the one quick revision statement for this point must contain. */
  quick: readonly string[];
  /**
   * The block that asks the student to write or sketch before anything is
   * shown. Named only for a point whose command word asks them to produce
   * something (derive, describe, represent), which choosing can't show.
   */
  write?: string;
};

export type EditionAssociations = {
  routes: readonly TopicRoute[];
  /** Legacy chapter guide slugs that differ from the route slug, by chapter ID. */
  chapterGuideSlugs: Readonly<Record<string, string>>;
  headings: readonly HeadingAssociation[];
  outlineSnapshots: readonly OutlineSnapshot[];
  lessons: readonly LessonPlan[];
};
