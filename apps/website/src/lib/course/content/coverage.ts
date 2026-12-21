// Which syllabus points have everything a student needs, and what is missing.
// Pure.

import { checkRefs } from "../questions/placed";
import type { QuestionBank } from "../questions/types";
import type { CourseEntry } from "../registry";
import { hiddenUpTo, isHidden, latestRevision, liveRevision, revisionOf, type Item, type QuestionBody, type SectionBody } from "./types";

/** ready: approved and shown. waiting: written but not approved. outdated: its notes changed after it was approved. */
export type PartState = "ready" | "waiting" | "outdated" | "hidden" | "missing";
export type PartKey = "notes" | "example" | "check" | "practice" | "later" | "cards";

export type Part = {
  key: PartKey;
  state: PartState;
  /** How many are approved, and how many are needed. */
  have: number;
  need: number;
  written: number;
  /** The items behind it, the one to open first at the front. */
  items: { kind: Item["kind"]; ref: string; state: PartState }[];
  /** Where in the lesson it is, when one block is named for it. */
  block?: string;
};

export type PointCoverage = {
  id: string;
  summary: string;
  section: string | null;
  sectionTitle: string;
  parts: Part[];
  reports: number;
  /** Every part a student needs is approved. Flashcards are extra. */
  ready: boolean;
};

const REQUIRED: PartKey[] = ["notes", "example", "check", "practice", "later"];
const WORST: PartState[] = ["hidden", "outdated", "missing", "waiting", "ready"];

const approvedAt = (item: Item) => item.approvals.at(-1)?.at.getTime() ?? 0;

function stateOf(item: Item | undefined, notes?: Item): PartState {
  if (!item || (!item.revisions.length && !item.draft)) return "missing";
  if (isHidden(item) && liveRevision(item)) return "hidden";
  if (!liveRevision(item)) return hiddenUpTo(item) && hiddenUpTo(item) >= latestRevision(item) ? "hidden" : "waiting";
  // The notes a question relies on were approved again after it was.
  if (notes && notes.approvals.length > 1 && approvedAt(notes) > approvedAt(item)) return "outdated";
  return "ready";
}

const bodyFor = <B>(item: Item) => revisionOf(item, liveRevision(item) ?? latestRevision(item))?.body as B | undefined;
const TEACHES_BY_SHOWING = new Set(["example", "steps", "figure", "motion-graph"]);

export function pointCoverage(
  entry: CourseEntry,
  bank: QuestionBank | undefined,
  items: readonly Item[],
  topicId: string,
  { cards = {}, reports = new Map() }: { cards?: Record<string, number>; reports?: ReadonlyMap<string, number> } = {},
): PointCoverage[] {
  const topic = entry.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === topicId);
  const plan = entry.associations.lessons.find((l) => l.topicId === topicId);
  const own = items.filter((i) => i.topicId === topicId);
  const checks = new Set(bank ? checkRefs(bank) : []);
  const reserves = new Set(Object.values(bank?.reserves ?? {}));
  const notesOf = (id: string) => own.find((i) => i.kind === "section" && i.ref === id);
  const questions = own.flatMap((item) => {
    const body = item.kind === "question" ? bodyFor<QuestionBody>(item) : undefined;
    if (!body) return [];
    const state = stateOf(item, notesOf(body.explain.section));
    return [{ item, body, state }];
  });

  return (topic?.points ?? []).map((point) => {
    const named = plan?.evidence?.[point.id];
    const section =
      plan?.sections.find((s) => s.id === named?.section) ?? plan?.sections.find((s) => s.points[0] === point.id) ?? plan?.sections.find((s) => s.points.includes(point.id)) ?? null;
    const notes = section ? notesOf(section.id) : undefined;
    const notesState = stateOf(notes);
    const body = notes && bodyFor<SectionBody>(notes);
    const explains = !named || !!body?.blocks.some((b) => b.id === named.explain);
    const shows = !!body?.blocks.some((b) => TEACHES_BY_SHOWING.has(b.kind) && (!named || b.id === named.example));
    const mine = questions.filter((q) => q.body.points[0] === point.id);
    const noteItems = section ? [{ kind: "section" as const, ref: section.id, state: notesState }] : [];

    const of = (key: PartKey, need: number, list: typeof questions): Part => {
      const sorted = [...list].sort((a, b) => WORST.indexOf(a.state) - WORST.indexOf(b.state));
      const have = list.filter((q) => q.state === "ready").length;
      const written = list.length;
      const worst = sorted[0]?.state;
      const state: PartState =
        worst === "hidden" || worst === "outdated" ? worst : have >= need ? "ready" : written >= need ? "waiting" : "missing";
      return { key, state, have, need, written, items: sorted.map((q) => ({ kind: "question", ref: q.item.ref, state: q.state })) };
    };
    const fromNotes = (key: PartKey, state: PartState, block?: string): Part => ({
      key,
      state,
      have: Number(state === "ready"),
      need: 1,
      written: Number(state !== "missing"),
      items: noteItems,
      ...(block && state !== "missing" && { block }),
    });
    const cardCount = cards[point.id] ?? 0;
    const parts: Part[] = [
      fromNotes("notes", explains ? notesState : "missing", named?.explain),
      fromNotes("example", shows ? notesState : "missing", named?.example),
      of("check", 1, mine.filter((q) => checks.has(q.item.ref))),
      of("practice", 2, mine.filter((q) => !reserves.has(q.item.ref) && !checks.has(q.item.ref))),
      of("later", 1, mine.filter((q) => reserves.has(q.item.ref))),
      { key: "cards", state: cardCount ? "ready" : "missing", have: cardCount, need: 1, written: cardCount, items: [] },
    ];
    return {
      id: point.id,
      summary: point.summary,
      section: section?.id ?? null,
      sectionTitle: section?.title ?? "",
      parts,
      reports:
        (section ? (reports.get(`section/${topicId}/${section.id}`) ?? 0) : 0) +
        mine.reduce((n, q) => n + (reports.get(`question/${topicId}/${q.item.ref}`) ?? 0), 0),
      ready: parts.every((p) => !REQUIRED.includes(p.key) || p.state === "ready"),
    };
  });
}

export const COVERAGE_FILTERS = {
  all: "All",
  missing: "Missing",
  waiting: "Waiting for review",
  outdated: "Out of date",
  reported: "Reported",
} as const;
export type CoverageFilter = keyof typeof COVERAGE_FILTERS;

export function inFilter(point: PointCoverage, filter: CoverageFilter): boolean {
  if (filter === "all") return true;
  if (filter === "reported") return point.reports > 0;
  const states = point.parts.filter((p) => REQUIRED.includes(p.key)).map((p) => p.state);
  if (filter === "outdated") return states.includes("outdated") || states.includes("hidden");
  return states.includes(filter);
}

/** Time reviewers spent on this topic, and what that comes to for each point that is ready. */
export function reviewTime(items: readonly Item[], topicId: string, ready: number) {
  const seconds = items
    .filter((i) => i.topicId === topicId)
    .flatMap((i) => i.history)
    .reduce((sum, event) => sum + (event.seconds ?? 0), 0);
  return { minutes: seconds / 60, perPoint: ready ? seconds / 60 / ready : null };
}
