import "server-only";

// Server reads for course pages. Public reads return display projections and
// are cached by edition; the staff report is never cached. No writes.

import { cachedQuery } from "@/lib/data-cache";
import { getSubjectPointCards } from "@/lib/flashcards/coverage";
import connectDB from "@/lib/mongodb";
import FlashcardOutline from "@/models/flashcardOutline";
import MCQ from "@/models/MCQ";
import subjectGuide from "@/models/subjectGuide";
import Topic from "@/models/Topic";
import {
  buildCourseTree,
  flashcardLinks,
  legacyTopicFor,
  resolveLesson,
  type CourseTree,
  type ResolvedLesson,
} from "./adapter";
import { normalizeBoard, type CourseKey, type Pathway } from "./ids";
import { findEntry, type CourseEntry } from "./registry";
import { courseReport, type CourseReport, type ReportInput } from "./report";
import { routeFor } from "./urls";
import type { LegacyTopicRow } from "./types";

const REVALIDATE = 86400;
/** "curriculum" is what existing Topic edits already invalidate. */
const tags = (key: CourseKey) => ["curriculum", `course:${key}`];

function entryOrThrow(key: CourseKey): CourseEntry {
  const entry = findEntry(key);
  if (!entry) throw new Error(`Unknown course edition ${key}`);
  return entry;
}

const LEGACY_FIELDS = "board level subject code chapterSlug slug topicId title -_id";

/** Published topic rows for the course, without bodies. One query. */
async function loadLegacyTopics(entry: CourseEntry): Promise<LegacyTopicRow[]> {
  await connectDB();
  const { subject, code, board } = entry.edition;
  const rows = await Topic.find({ subject, code, published: true })
    .select(LEGACY_FIELDS)
    .lean<LegacyTopicRow[]>();
  return rows.filter((row) => normalizeBoard(row.board) === board);
}

export function getCourseTree(key: CourseKey, pathway: Pathway): Promise<CourseTree> {
  const entry = entryOrThrow(key);
  return cachedQuery(
    ["course", "tree", key, pathway],
    async () => buildCourseTree(entry, await loadLegacyTopics(entry), pathway),
    { revalidate: REVALIDATE, tags: tags(key) },
  );
}

export type LessonRead = {
  lesson: ResolvedLesson;
  /** Null when no published record matches the route. */
  body: { detailedNotesMarkdown: string; quickRevisionMarkdown: string } | null;
};

/** One lesson and its body. Null for a topic outside the edition. */
export function getLesson(key: CourseKey, topicId: string): Promise<LessonRead | null> {
  const entry = entryOrThrow(key);
  if (!entry.edition.chapters.some((c) => c.topics.some((t) => t.id === topicId))) {
    return Promise.resolve(null);
  }
  return cachedQuery(
    ["course", "lesson", key, topicId],
    async () => {
      const body = await loadLessonBody(entry, topicId);
      const lesson = resolveLesson(entry, topicId, body);
      return lesson && { lesson, body };
    },
    { revalidate: REVALIDATE, tags: tags(key) },
  );
}

async function loadLessonBody(entry: CourseEntry, topicId: string) {
  const route = routeFor(entry, topicId);
  if (!route) return null;
  await connectDB();
  const { board, subject, code } = entry.edition;
  const doc = await Topic.findOne({
    board,
    subject,
    code,
    level: route.level,
    topicId,
    chapterSlug: route.chapterSlug,
    slug: route.slug,
    published: true,
  })
    .select(`${LEGACY_FIELDS} detailedNotesMarkdown quickRevisionMarkdown`)
    .lean<LegacyTopicRow & { detailedNotesMarkdown?: string; quickRevisionMarkdown?: string }>();
  if (!doc || !legacyTopicFor(entry, route, [doc])) return null;
  return {
    detailedNotesMarkdown: doc.detailedNotesMarkdown ?? "",
    quickRevisionMarkdown: doc.quickRevisionMarkdown ?? "",
  };
}

export type LinkedAssets = {
  /** Point key → number of linked live cards, verified snapshots only. */
  flashcards: Record<string, number>;
  /** Questions with a reviewed mapping to a point in this topic. */
  verifiedQuestions: number;
  /** Published legacy questions on this topic with no reviewed mapping. Staff-facing only. */
  unmappedLegacyQuestions: number;
};

export function getLinkedAssets(key: CourseKey, topicId: string): Promise<LinkedAssets> {
  const entry = entryOrThrow(key);
  return cachedQuery(
    ["course", "assets", key, topicId],
    async () => {
      const prefix = `${key}/`;
      const links = flashcardLinks(entry, await getSubjectPointCards(entry.edition.subject));
      const flashcards = Object.fromEntries(
        [...links]
          .filter(([point]) => point.slice(prefix.length).split("/")[1]?.startsWith(`${topicId}.`))
          .map(([point, cards]) => [point, cards.length]),
      );
      await connectDB();
      const legacy = await MCQ.countDocuments({
        board: entry.edition.board,
        subject: entry.edition.subject,
        code: entry.edition.code,
        topicId,
        published: true,
      });
      // No legacy question carries a reviewed mapping yet.
      return { flashcards, verifiedQuestions: 0, unmappedLegacyQuestions: legacy };
    },
    { revalidate: REVALIDATE, tags: [...tags(key), "flashcards"] },
  );
}

export type Availability = {
  lessons: number;
  topics: number;
  plannedSections: number;
  transcribedPoints: number;
  verifiedQuestions: number;
  flashcardPoints: number;
};

/** Counts for a course list. Reads no lesson bodies and no attempts. */
export function getAvailability(key: CourseKey): Promise<Availability> {
  const entry = entryOrThrow(key);
  return cachedQuery(
    ["course", "availability", key],
    async () => {
      const tree = buildCourseTree(entry, await loadLegacyTopics(entry), "full");
      const links = flashcardLinks(entry, await getSubjectPointCards(entry.edition.subject));
      return {
        lessons: tree.counts.lessons,
        topics: tree.counts.topics,
        plannedSections: entry.associations.lessons.reduce((n, l) => n + l.sections.length, 0),
        transcribedPoints: entry.edition.chapters.reduce(
          (n, c) => n + c.topics.reduce((m, t) => m + t.points.length, 0),
          0,
        ),
        verifiedQuestions: 0,
        flashcardPoints: links.size,
      };
    },
    { revalidate: REVALIDATE, tags: [...tags(key), "flashcards"] },
  );
}

type GuideDoc = { _id: unknown; chapters?: { slug?: string; title?: string }[] };
type OutlineDoc = { _id: unknown; board: string; level: string; code: string; years: string; revision: number };

/** Staff only. Uncached, so it always reflects the database. Callers check access. */
export async function getCourseReport(key: CourseKey): Promise<CourseReport> {
  const entry = entryOrThrow(key);
  const { subject, code } = entry.edition;
  const [legacyTopics, guides, mcqs, outlines] = await Promise.all([
    loadLegacyTopics(entry),
    subjectGuide.find({ examCode: code }, { "chapters.slug": 1, "chapters.title": 1 }).lean<GuideDoc[]>(),
    MCQ.aggregate<{ _id: string; count: number }>([
      { $match: { board: entry.edition.board, subject, code, published: true } },
      { $group: { _id: "$topicId", count: { $sum: 1 } } },
    ]),
    FlashcardOutline.find(
      { subject, status: "approved" },
      { board: 1, level: 1, code: 1, years: 1, revision: 1 },
    ).lean<OutlineDoc[]>(),
  ]);
  const bodies: ReportInput["bodies"] = {};
  for (const plan of entry.associations.lessons) {
    bodies[plan.topicId] = await loadLessonBody(entry, plan.topicId);
  }
  return courseReport(entry, {
    legacyTopics,
    bodies,
    guides: guides.map((guide) => ({
      id: String(guide._id),
      chapters: (guide.chapters ?? []).map((c) => ({ slug: c.slug ?? "", title: c.title ?? "" })),
    })),
    unmappedQuestionsByTopic: Object.fromEntries(mcqs.map((row) => [String(row._id), row.count])),
    approvedOutlines: outlines.map((o) => ({
      id: String(o._id),
      board: o.board,
      level: o.level,
      code: o.code,
      years: o.years,
      revision: o.revision ?? 0,
    })),
  });
}
