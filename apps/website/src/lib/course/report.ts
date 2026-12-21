// The staff mapping report: everything that does not yet line up between the
// edition, its associations and legacy records. Pure and deterministic. It
// never includes lesson text, question stems, answers or account data.

import { isApproved, legacyTopicFor, resolveLesson } from "./adapter";
import { compareSyllabusIds, normalizeBoard, normalizeLevel } from "./ids";
import type { CourseEntry } from "./registry";
import type { LegacyTopicRow, Review } from "./types";
import { routeFor } from "./urls";

export type ReportInput = {
  legacyTopics: readonly LegacyTopicRow[];
  /** Bodies of topics with a lesson plan. Null when no published record matched. */
  bodies: Record<string, { detailedNotesMarkdown: string; quickRevisionMarkdown: string } | null>;
  guides: readonly { id: string; chapters: readonly { slug: string; title: string }[] }[];
  unmappedQuestionsByTopic: Readonly<Record<string, number>>;
  approvedOutlines: readonly {
    id: string;
    board: string;
    level: string;
    code: string;
    years: string;
    revision: number;
  }[];
};

export type IssueKind =
  | "review-pending"
  | "legacy-topic-unmatched"
  | "route-without-lesson"
  | "topic-without-lesson"
  | "points-not-transcribed"
  | "heading-unmapped"
  | "point-uncovered"
  | "point-unknown"
  | "quick-revision-missing"
  | "guide-duplicate"
  | "guide-slug-mismatch"
  | "guide-chapter-unknown"
  | "questions-unmapped"
  | "outline-not-snapshotted"
  | "snapshot-stale";

export type ReportIssue = { kind: IssueKind; ref: string; detail: string };

export type LessonMapRow = {
  topicId: string;
  title: string;
  planReview: Review["status"];
  sections: {
    id: string;
    title: string;
    points: { id: string; summary: string }[];
    legacyHeadings: string[];
  }[];
  unmappedHeadings: string[];
  uncoveredPoints: string[];
  hasQuickRevision: boolean;
  url: string | null;
};

export type CourseReport = {
  course: string;
  title: string;
  structureReview: Review;
  issues: ReportIssue[];
  lessons: LessonMapRow[];
  counts: Record<IssueKind, number>;
};

const KIND_ORDER: IssueKind[] = [
  "review-pending",
  "point-unknown",
  "route-without-lesson",
  "legacy-topic-unmatched",
  "heading-unmapped",
  "point-uncovered",
  "quick-revision-missing",
  "guide-slug-mismatch",
  "guide-chapter-unknown",
  "guide-duplicate",
  "snapshot-stale",
  "outline-not-snapshotted",
  "questions-unmapped",
  "topic-without-lesson",
  "points-not-transcribed",
];

export function courseReport(entry: CourseEntry, input: ReportInput): CourseReport {
  const { edition, associations } = entry;
  const issues: ReportIssue[] = [];
  const add = (kind: IssueKind, ref: string, detail: string) => issues.push({ kind, ref, detail });
  const topics = edition.chapters.flatMap((chapter) => chapter.topics.map((topic) => ({ chapter, topic })));

  if (!isApproved(edition.structureReview)) {
    add("review-pending", edition.key, "Chapter and topic list is not approved by a Physics reviewer.");
  }

  // Topics and their legacy lessons.
  for (const { chapter, topic } of topics) {
    const route = routeFor(entry, topic.id);
    if (!route) {
      add("topic-without-lesson", topic.id, `No lesson route for ${topic.title}.`);
    } else if (!legacyTopicFor(entry, route, input.legacyTopics)) {
      add("route-without-lesson", topic.id, `No published record at ${route.chapterSlug}/${route.slug}.`);
    }
    if (topic.points.length === 0) {
      add("points-not-transcribed", topic.id, `${chapter.stage.toUpperCase()} topic has no syllabus points yet.`);
    } else if (!isApproved(topic.pointsReview)) {
      add("review-pending", topic.id, `${topic.points.length} points are not approved by a Physics reviewer.`);
    }
    const questions = input.unmappedQuestionsByTopic[topic.id] ?? 0;
    if (questions > 0) {
      add("questions-unmapped", topic.id, `${questions} published questions have no reviewed point mapping.`);
    }
  }
  for (const row of input.legacyTopics) {
    const route = associations.routes.find((r) => r.topicId === row.topicId);
    if (!route || !legacyTopicFor(entry, route, [row])) {
      add(
        "legacy-topic-unmatched",
        `${row.chapterSlug}/${row.slug}`,
        `Published ${row.topicId} ${row.title} has no matching route. It stays reachable but unverified.`,
      );
    }
  }
  const known = new Set(topics.map(({ topic }) => topic.id));
  for (const [topicId, count] of Object.entries(input.unmappedQuestionsByTopic)) {
    if (!known.has(topicId) && count > 0) {
      add("questions-unmapped", topicId, `${count} published questions name a topic outside this edition.`);
    }
  }

  // Lesson plans against the legacy bodies.
  const lessons: LessonMapRow[] = [];
  for (const plan of associations.lessons) {
    const body = input.bodies[plan.topicId] ?? null;
    const lesson = resolveLesson(entry, plan.topicId, body);
    if (!lesson) {
      add("point-unknown", plan.topicId, "Lesson plan names a topic outside the edition.");
      continue;
    }
    if (!isApproved(plan.review)) {
      add("review-pending", plan.topicId, "Section plan and heading mapping are proposals.");
    }
    for (const heading of lesson.unmappedHeadings) add("heading-unmapped", plan.topicId, heading);
    for (const point of lesson.uncoveredPoints) add("point-uncovered", point, "No section teaches this point.");
    for (const point of lesson.unknownPoints) add("point-unknown", point, "A section names a point outside the topic.");
    if (body && !lesson.hasQuickRevision) {
      add("quick-revision-missing", plan.topicId, "The legacy record has no quick revision text.");
    }
    lessons.push({
      topicId: lesson.topicId,
      title: lesson.title,
      planReview: lesson.planReview,
      sections: lesson.sections.map(({ points, ...section }) => ({
        ...section,
        points: points.map(({ id, summary }) => ({ id, summary })),
      })),
      unmappedHeadings: lesson.unmappedHeadings,
      uncoveredPoints: lesson.uncoveredPoints,
      hasQuickRevision: lesson.hasQuickRevision,
      url: lesson.url,
    });
  }

  // The legacy chapter guide.
  if (input.guides.length > 1) {
    add("guide-duplicate", edition.code, `${input.guides.length} chapter guide documents share this code.`);
  }
  const routeSlugs = new Map(
    edition.chapters.map((chapter) => [
      chapter.id,
      chapter.topics.map((t) => routeFor(entry, t.id)?.chapterSlug).find(Boolean),
    ]),
  );
  const guideSlugs = new Set(input.guides.flatMap((g) => g.chapters.map((c) => c.slug)));
  for (const [chapterId, slug] of routeSlugs) {
    if (!slug) continue;
    const guideSlug = associations.chapterGuideSlugs[chapterId] ?? slug;
    if (guideSlug !== slug) {
      add("guide-slug-mismatch", chapterId, `Route ${slug} cannot find guide ${guideSlug}.`);
    } else if (input.guides.length && !guideSlugs.has(slug)) {
      add("guide-slug-mismatch", chapterId, `No guide chapter matches route ${slug}.`);
    }
  }
  const expected = new Set(
    [...routeSlugs].flatMap(([id, slug]) => (slug ? [associations.chapterGuideSlugs[id] ?? slug] : [])),
  );
  for (const slug of [...guideSlugs].sort()) {
    if (slug && !expected.has(slug)) {
      add("guide-chapter-unknown", slug, "Guide chapter has no published route in this edition.");
    }
  }

  // Flashcard outlines for this course.
  for (const outline of input.approvedOutlines) {
    const level = normalizeLevel(outline.level);
    if (normalizeBoard(outline.board) !== edition.board || outline.code !== edition.code || !level) continue;
    const snapshot = associations.outlineSnapshots.find((s) => s.outlineId === outline.id);
    const ref = `${outline.board} ${outline.level} ${outline.years} r${outline.revision}`;
    if (!snapshot) {
      add(
        "outline-not-snapshotted",
        ref,
        outline.years === edition.years
          ? "Approved outline is not frozen for this edition, so its cards stay unlinked."
          : "Approved outline belongs to other exam years and cannot link to this edition.",
      );
    } else if (snapshot.revision !== outline.revision || snapshot.years !== outline.years) {
      add("snapshot-stale", ref, `Frozen at r${snapshot.revision} ${snapshot.years}. Cards stay unlinked until re-approved.`);
    }
  }

  const rank = (kind: IssueKind) => KIND_ORDER.indexOf(kind);
  // Within a kind, edition-wide issues come before per-topic ones.
  const scope = (issue: ReportIssue) => (issue.ref === edition.key ? 0 : 1);
  issues.sort(
    (a, b) =>
      rank(a.kind) - rank(b.kind) ||
      scope(a) - scope(b) ||
      compareSyllabusIds(a.ref, b.ref) ||
      a.detail.localeCompare(b.detail),
  );
  const counts = Object.fromEntries(KIND_ORDER.map((kind) => [kind, 0])) as Record<IssueKind, number>;
  for (const issue of issues) counts[issue.kind]++;

  return { course: edition.key, title: edition.title, structureReview: edition.structureReview, issues, lessons, counts };
}
