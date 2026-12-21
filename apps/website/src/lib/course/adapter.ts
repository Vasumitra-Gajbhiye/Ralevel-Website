// Pure joins between an edition, its reviewed associations and legacy
// records. No database access: server.ts loads the inputs. Everything here is
// deterministic so tests and the staff report see the same answer.

import {
  compareSyllabusIds,
  normalizeBoard,
  pathwayStages,
  pointKey,
  sortBySyllabusId,
  type Pathway,
  type PointKey,
  type Stage,
} from "./ids";
import { normalizeHeading } from "./headings";
import type { CourseEntry } from "./registry";
import type { LegacyTopicRow, QuestionMapping, Review, SyllabusTopic, TopicRoute } from "./types";
import { lessonUrl, routeFor } from "./urls";

export const isApproved = (review: Review) => review.status === "approved";

/* ------------------------------ Legacy topics ----------------------------- */

/**
 * The published legacy record behind a route, matched on every identity field.
 * A record with the right number but a different slug, level or chapter is
 * not the same lesson, so it stays unlinked and appears in the staff report.
 */
export function legacyTopicFor(
  entry: CourseEntry,
  route: TopicRoute,
  rows: readonly LegacyTopicRow[],
): LegacyTopicRow | null {
  const { board, subject, code } = entry.edition;
  return (
    rows.find(
      (row) =>
        normalizeBoard(row.board) === board &&
        row.subject === subject &&
        row.code === code &&
        row.level === route.level &&
        row.topicId === route.topicId &&
        row.chapterSlug === route.chapterSlug &&
        row.slug === route.slug,
    ) ?? null
  );
}

/* ------------------------------- Course tree ------------------------------ */

export type TreeTopic = {
  id: string;
  title: string;
  /** Canonical lesson URL. Null when no published lesson matches the route. */
  url: string | null;
  lesson: "available" | "missing";
  points: number;
  pointsReview: Review["status"];
};

export type TreeChapter = {
  id: string;
  stage: Stage;
  title: string;
  topics: TreeTopic[];
};

export type CourseTree = {
  course: string;
  title: string;
  years: string;
  pathway: Pathway;
  stages: { id: Stage; label: string; papers: readonly string[]; chapters: TreeChapter[] }[];
  counts: { chapters: number; topics: number; lessons: number; transcribedTopics: number };
  structureReview: Review["status"];
};

export function buildCourseTree(
  entry: CourseEntry,
  rows: readonly LegacyTopicRow[],
  pathway: Pathway,
): CourseTree {
  const { edition } = entry;
  const stages = pathwayStages(pathway).flatMap((stageId) => {
    const stage = edition.stages.find((s) => s.id === stageId);
    // An edition without this stage (e.g. AS-only) contributes nothing.
    if (!stage) return [];
    const chapters = sortBySyllabusId(
      edition.chapters.filter((chapter) => chapter.stage === stageId),
      (chapter) => chapter.id,
    ).map((chapter) => ({
      id: chapter.id,
      stage: chapter.stage,
      title: chapter.title,
      topics: sortBySyllabusId(chapter.topics, (t) => t.id).map((topic) => treeTopic(entry, topic, rows)),
    }));
    return [{ id: stageId, label: stage.label, papers: stage.papers, chapters }];
  });
  const topics = stages.flatMap((s) => s.chapters.flatMap((c) => c.topics));
  return {
    course: edition.key,
    title: edition.title,
    years: edition.years,
    pathway,
    stages,
    counts: {
      chapters: stages.reduce((n, s) => n + s.chapters.length, 0),
      topics: topics.length,
      lessons: topics.filter((t) => t.lesson === "available").length,
      transcribedTopics: topics.filter((t) => t.points > 0).length,
    },
    structureReview: edition.structureReview.status,
  };
}

function treeTopic(entry: CourseEntry, topic: SyllabusTopic, rows: readonly LegacyTopicRow[]): TreeTopic {
  const route = routeFor(entry, topic.id);
  const available = !!route && !!legacyTopicFor(entry, route, rows);
  return {
    id: topic.id,
    title: topic.title,
    url: available ? lessonUrl(entry, topic.id) : null,
    lesson: available ? "available" : "missing",
    points: topic.points.length,
    pointsReview: topic.pointsReview.status,
  };
}

/* --------------------------------- Lesson --------------------------------- */

/** Markdown ATX headings outside fenced code, in order. */
export function extractHeadings(markdown: string): string[] {
  const headings: string[] = [];
  let fenced = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const match = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) headings.push(match[1]);
  }
  return headings;
}

export type LessonSectionView = {
  id: string;
  title: string;
  points: { id: string; summary: string; key: PointKey }[];
  legacyHeadings: string[];
};

export type ResolvedLesson = {
  lessonId: string;
  course: string;
  topicId: string;
  title: string;
  url: string | null;
  quickUrl: string | null;
  sections: LessonSectionView[];
  /** Headings in the legacy body with no reviewed association. */
  unmappedHeadings: string[];
  /** Point IDs no section teaches. */
  uncoveredPoints: string[];
  /** Section points that are not in the edition. Always a data error. */
  unknownPoints: string[];
  hasQuickRevision: boolean;
  planReview: Review["status"];
};

/**
 * The lesson shape for a topic: sections with stable anchors, the points each
 * teaches, and how the legacy body lines up. Returns null for a topic that is
 * not in the edition.
 */
export function resolveLesson(
  entry: CourseEntry,
  topicId: string,
  body: { detailedNotesMarkdown?: string; quickRevisionMarkdown?: string } | null,
): ResolvedLesson | null {
  const { edition, associations } = entry;
  const chapter = edition.chapters.find((c) => c.topics.some((t) => t.id === topicId));
  const topic = chapter?.topics.find((t) => t.id === topicId);
  if (!chapter || !topic) return null;

  const plan = associations.lessons.find((lesson) => lesson.topicId === topicId);
  const headings = associations.headings.filter((h) => h.topicId === topicId);
  const found = extractHeadings(body?.detailedNotesMarkdown ?? "");
  const pointById = new Map(topic.points.map((point) => [point.id, point]));

  const sections = (plan?.sections ?? []).map((section) => ({
    id: section.id,
    title: section.title,
    points: section.points.flatMap((id) => {
      const point = pointById.get(id);
      return point ? [{ id, summary: point.summary, key: pointKey(edition.key, chapter.stage, id) }] : [];
    }),
    legacyHeadings: found.filter((heading) =>
      headings.some((h) => h.section === section.id && h.heading === normalizeHeading(heading)),
    ),
  }));
  const taught = new Set(plan?.sections.flatMap((s) => s.points) ?? []);

  return {
    lessonId: `${edition.key}/${topicId}`,
    course: edition.key,
    topicId,
    title: topic.title,
    url: body ? lessonUrl(entry, topicId) : null,
    quickUrl: body?.quickRevisionMarkdown?.trim() ? lessonUrl(entry, topicId, { view: "quick" }) : null,
    sections,
    unmappedHeadings: found.filter(
      (heading) => !headings.some((h) => h.heading === normalizeHeading(heading)),
    ),
    uncoveredPoints: topic.points.map((p) => p.id).filter((id) => !taught.has(id)),
    unknownPoints: [...taught].filter((id) => !pointById.has(id)).sort(compareSyllabusIds),
    hasQuickRevision: !!body?.quickRevisionMarkdown?.trim(),
    planReview: plan?.review.status ?? "unverified",
  };
}

/**
 * Where each section starts in the legacy body: normalised heading → section
 * ID, first heading only, so an anchor is never repeated.
 */
export function sectionAnchors(lesson: ResolvedLesson): Record<string, string> {
  return Object.fromEntries(
    lesson.sections.flatMap((section) =>
      section.legacyHeadings.length ? [[normalizeHeading(section.legacyHeadings[0]), section.id]] : [],
    ),
  );
}

/* ------------------------------ Associations ------------------------------ */

/**
 * The edition point a question is mapped to, or null. The mapping must name
 * this exact edition: a 2028–2030 question tagged "2.1.3" never lands on the
 * 2025–2027 point with the same number.
 */
export function questionPoint(
  entry: CourseEntry,
  mapping: QuestionMapping | null | undefined,
): { key: PointKey; verified: boolean } | null {
  if (!mapping || mapping.course !== entry.edition.key) return null;
  for (const chapter of entry.edition.chapters) {
    for (const topic of chapter.topics) {
      if (topic.points.some((point) => point.id === mapping.pointId)) {
        return {
          key: pointKey(entry.edition.key, chapter.stage, mapping.pointId),
          verified: isApproved(mapping.review),
        };
      }
    }
  }
  return null;
}

/** Live, exactly-matching card tags for one approved outline. */
export type OutlineCards = {
  outlineId: string;
  revision: number;
  years: string;
  /** Point ID → `deckId:cardId`, only for cards still exactly as tagged. */
  points: Readonly<Record<string, readonly string[]>>;
};

/**
 * Flashcards linked to each edition point. Cards count only through an
 * approved snapshot whose outline still has the frozen revision and years, and
 * only for points in this edition. The card lists come from
 * getSubjectPointCards, which already drops edited and withdrawn cards, so a
 * withdrawn card loses its link here too.
 */
export function flashcardLinks(
  entry: CourseEntry,
  outlines: readonly OutlineCards[],
): Map<PointKey, string[]> {
  const links = new Map<PointKey, string[]>();
  const stageOf = new Map(
    entry.edition.chapters.flatMap((c) => c.topics.flatMap((t) => t.points.map((p) => [p.id, c.stage] as const))),
  );
  for (const snapshot of entry.associations.outlineSnapshots) {
    if (!isApproved(snapshot.review)) continue;
    const outline = outlines.find(
      (o) => o.outlineId === snapshot.outlineId && o.revision === snapshot.revision && o.years === snapshot.years,
    );
    if (!outline || snapshot.years !== entry.edition.years) continue;
    for (const [pointId, cards] of Object.entries(outline.points)) {
      const stage = stageOf.get(pointId);
      if (!stage || cards.length === 0) continue;
      const key = pointKey(entry.edition.key, stage, pointId);
      links.set(key, [...new Set([...(links.get(key) ?? []), ...cards])].sort());
    }
  }
  return links;
}
