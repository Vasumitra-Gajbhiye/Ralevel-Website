// Which syllabus points have everything a student needs, how far each has got,
// and what is missing. Four levels, each harder than the last:
//
//   written      every part exists
//   approved     every part is approved, shown, and counted only once. The
//                approval may be the writer's own
//   reviewed     and everything students get for the point was approved or
//                checked by an account that didn't write it
//   pilot ready  and nothing is being changed, and no student report is open
//
// Pure. It can tell that two different accounts were involved. It can't tell
// whether either belongs to a qualified Physics teacher: no role, flag or
// record in the site says so. That evidence is a named person's signature,
// kept outside the site, and is never worked out here.

import { checkRefs } from "../questions/placed";
import type { QuestionBank } from "../questions/types";
import type { CourseEntry } from "../registry";
import { alike } from "./alike";
import {
  hasPendingEdit,
  hiddenUpTo,
  independentlyReviewed,
  isHidden,
  latestRevision,
  liveNotes,
  liveRevision,
  revisionOf,
  type Item,
  type QuestionBody,
  type SectionBody,
} from "./types";

/**
 * ready: approved and shown. waiting: written but not approved. outdated: its
 * notes changed after it was approved. repeated: it is there, but it is the
 * same thing already counted somewhere else.
 */
export type PartState = "ready" | "waiting" | "outdated" | "hidden" | "repeated" | "missing";
export type PartKey = "notes" | "example" | "quick" | "write" | "check" | "practice" | "later" | "cards";

export type PartItem = {
  kind: Item["kind"];
  ref: string;
  state: PartState;
  /** The question it repeats, and why it looks that way. */
  repeats?: { of: string; why: string };
};

export type Part = {
  key: PartKey;
  state: PartState;
  /** How many are approved and count, and how many are needed. */
  have: number;
  need: number;
  written: number;
  /** The items behind it, the one to open first at the front. */
  items: PartItem[];
  /** Where in the lesson it is, when one block is named for it. */
  block?: string;
  /** The quick revision statement counted for this point, word for word. */
  text?: string;
  /** What a reviewer's "shared" note calls the block or statement. */
  name?: string;
  /** Why it is counted as a repeat, and what a reviewer can do about it. */
  why?: string;
};

export type Level = "missing" | "written" | "approved" | "reviewed" | "pilot";

export type PointCoverage = {
  id: string;
  summary: string;
  section: string | null;
  sectionTitle: string;
  parts: Part[];
  reports: number;
  /** Every part a student needs exists. Flashcards are extra. */
  written: boolean;
  /** Every part a student needs is approved, shown and counted once. Says nothing about who approved. */
  approved: boolean;
  /** Approved, and everything students get for it was approved or checked by an account that didn't write it. */
  reviewed: boolean;
  /** Reviewed, with nothing being changed and no open report. Not a teacher's sign-off: see the top of this file. */
  pilotReady: boolean;
  level: Level;
  /** What stops it being ready for a pilot, in words. Empty when it is. */
  blockers: string[];
};

/** `write` is listed only for a point the edition names one for, and is needed whenever it is listed. */
const REQUIRED: PartKey[] = ["notes", "example", "quick", "write", "check", "practice", "later"];
const WORST: PartState[] = ["hidden", "outdated", "repeated", "missing", "waiting", "ready"];

export const PART_NAMES: Record<PartKey, string> = {
  notes: "Explanation",
  example: "Worked or visual example",
  quick: "Quick revision statement",
  write: "Task to write first",
  check: "Question in the lesson",
  practice: "Practice questions",
  later: "Question kept for a later day",
  cards: "Flashcards",
};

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

const plain = (md: string) => md.replace(/[*_]/g, "").toLowerCase();

/** The first quick revision statement that has every one of these words, or -1. */
export function quickStatement(points: readonly string[], terms: readonly string[] | undefined): number {
  if (!terms?.length) return -1;
  return points.findIndex((p) => terms.every((t) => plain(p).includes(t.toLowerCase())));
}

/** The name a reviewer's "shared" note uses for a quick revision statement. */
export const quickRef = (index: number) => `quick-${index + 1}`;

/** A reviewer who didn't write either has said these two are different questions, and neither has changed since. */
function saidDistinct(a: Item, b: Item): boolean {
  const vouches = (from: Item, to: Item) =>
    liveNotes(from, "distinct").some((n) => n.about === to.ref && n.aboutRevision === liveRevision(to));
  return vouches(a, b) || vouches(b, a);
}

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
  type Asked = (typeof questions)[number];

  /** Each lesson block or quick statement counts for the first point that names it. */
  const used = new Map<string, string>();

  return (topic?.points ?? []).map((point) => {
    const named = plan?.evidence?.[point.id];
    const section =
      plan?.sections.find((s) => s.id === named?.section) ?? plan?.sections.find((s) => s.points[0] === point.id) ?? plan?.sections.find((s) => s.points.includes(point.id)) ?? null;
    const notes = section ? notesOf(section.id) : undefined;
    const notesState = stateOf(notes);
    const body = notes && bodyFor<SectionBody>(notes);
    // Without explicit evidence we can only attribute blocks to a single-point section.
    const single = section?.points.length === 1;
    const explains = !!body?.blocks.some((b) => named ? b.id === named.explain : single && b.kind === "text");
    const shows = !!body?.blocks.some((b) => TEACHES_BY_SHOWING.has(b.kind) && (named ? b.id === named.example : single));
    const statement = !body ? -1 : !named && single && body.quick.points.length ? 0 : quickStatement(body.quick.points, named?.quick);
    const writes = !!named?.write && !!body?.blocks.some((b) => b.id === named.write && b.kind === "steps" && !!b.write);
    const mine = questions.filter((q) => q.body.points[0] === point.id);
    const noteItems: PartItem[] = section ? [{ kind: "section", ref: section.id, state: notesState }] : [];

    /** A question is a repeat when it looks like one of `others` and no reviewer has said otherwise. */
    const repeatOf = (q: Asked, others: readonly Asked[]) => {
      for (const other of others) {
        if (other === q || other.state === "hidden") continue;
        const why = alike(other.body, q.body);
        if (why && !saidDistinct(q.item, other.item)) return { of: other.item.ref, why };
      }
      return undefined;
    };

    const of = (key: PartKey, need: number, list: Asked[], against: readonly Asked[] = []): Part => {
      const counted: Asked[] = [];
      const rows = list.map((q) => {
        const repeats = repeatOf(q, [...against, ...counted]);
        if (!repeats) counted.push(q);
        return { q, repeats };
      });
      const sorted = [...rows].sort((a, b) => WORST.indexOf(a.q.state) - WORST.indexOf(b.q.state));
      const have = counted.filter((q) => q.state === "ready").length;
      const worst = sorted[0]?.q.state;
      const repeat = rows.find((r) => r.repeats);
      const state: PartState =
        worst === "hidden" || worst === "outdated"
          ? worst
          : have >= need
            ? "ready"
            : counted.length >= need
              ? "waiting"
              : list.length >= need && repeat
                ? "repeated"
                : "missing";
      return {
        key,
        state,
        have,
        need,
        written: list.length,
        items: sorted.map(({ q, repeats }) => ({ kind: "question", ref: q.item.ref, state: q.state, ...(repeats && { repeats }) })),
        ...(state === "repeated" && repeat?.repeats && {
          why: `${repeat.q.item.ref} looks like ${repeat.repeats.of}. ${repeat.repeats.why} Write a different one, or have a reviewer who wrote neither record why they differ.`,
        }),
      };
    };

    /** Something in the notes: the block or statement named for this point. */
    const fromNotes = (key: PartKey, found: boolean, name: string | undefined, more: Partial<Part> = {}): Part => {
      const shareKey = section && name ? `${section.id}/${name}` : null;
      const first = shareKey ? used.get(shareKey) : undefined;
      if (shareKey && found && !first) used.set(shareKey, point.id);
      const excused = !!notes && !!name && liveNotes(notes, "shared").some((n) => n.about === name);
      const state: PartState = !found ? "missing" : first && first !== point.id && !excused ? (notesState === "hidden" ? "hidden" : "repeated") : notesState;
      return {
        key,
        state,
        have: Number(state === "ready"),
        need: 1,
        written: Number(found && notesState !== "missing"),
        items: noteItems,
        ...(name && found && key !== "quick" && { block: name }),
        ...(name && found && { name }),
        ...more,
        ...(state === "repeated" && {
          why: `Already counted for ${first}. Name something else for this point, or have a reviewer who didn’t write the section record why it teaches both.`,
        }),
      };
    };

    const check = mine.filter((q) => checks.has(q.item.ref));
    const practice = mine.filter((q) => !reserves.has(q.item.ref) && !checks.has(q.item.ref));
    const cardCount = cards[point.id] ?? 0;
    const parts: Part[] = [
      fromNotes("notes", explains && notesState !== "missing", named?.explain),
      fromNotes("example", shows && notesState !== "missing", named?.example),
      fromNotes("quick", statement >= 0, statement >= 0 ? quickRef(statement) : undefined, statement >= 0 ? { text: body!.quick.points[statement] } : {}),
      ...(named?.write ? [fromNotes("write", writes && notesState !== "missing", named.write)] : []),
      of("check", 1, check),
      of("practice", 2, practice),
      // Kept back to see whether the idea transfers, so it can't be a question the student has already met in other clothes.
      of("later", 1, mine.filter((q) => reserves.has(q.item.ref)), [...check, ...practice]),
      { key: "cards", state: cardCount ? "ready" : "missing", have: cardCount, need: 1, written: cardCount, items: [] },
    ];
    const needed = parts.filter((p) => REQUIRED.includes(p.key));
    const written = needed.every((p) => p.state !== "missing");
    const approved = needed.every((p) => p.state === "ready");
    const open =
      (section ? (reports.get(`section/${topicId}/${section.id}`) ?? 0) : 0) +
      mine.reduce((n, q) => n + (reports.get(`question/${topicId}/${q.item.ref}`) ?? 0), 0);

    // Everything students would get for this point, not only the items that were counted.
    const served = [...(notes ? [notes] : []), ...mine.map((q) => q.item)].filter((item) => liveRevision(item) !== null && !isHidden(item));
    const selfOnly = served.filter((item) => !independentlyReviewed(item)).map((item) => item.ref);
    const changing = [...(notes ? [notes] : []), ...mine.map((q) => q.item)].filter(hasPendingEdit).map((item) => item.ref);
    const blockers = [
      ...needed.filter((p) => p.state !== "ready").map((p) => `${PART_NAMES[p.key]}: ${p.why ?? STATE_WORDS[p.state]}`),
      ...(selfOnly.length ? [`Approved only by whoever wrote it: ${selfOnly.join(", ")}. Someone else has to check each one.`] : []),
      ...(changing.length ? [`A change is being written or is waiting for a decision: ${changing.join(", ")}.`] : []),
      ...(open ? [`${open} open ${open === 1 ? "report" : "reports"} from students.`] : []),
    ];
    const reviewed = approved && selfOnly.length === 0;
    const pilotReady = reviewed && blockers.length === 0;
    return {
      id: point.id,
      summary: point.summary,
      section: section?.id ?? null,
      sectionTitle: section?.title ?? "",
      parts,
      reports: open,
      written,
      approved,
      reviewed,
      pilotReady,
      level: pilotReady ? "pilot" : reviewed ? "reviewed" : approved ? "approved" : written ? "written" : "missing",
      blockers,
    };
  });
}

const STATE_WORDS: Record<PartState, string> = {
  ready: "ready",
  waiting: "written, not approved",
  outdated: "its notes changed after it was approved",
  hidden: "hidden from students",
  repeated: "the same thing is already counted elsewhere",
  missing: "missing",
};

export const LEVEL_LABELS: Record<Level, string> = {
  missing: "Not all written",
  written: "Written, not approved",
  approved: "Approved, not yet checked by someone else",
  reviewed: "Checked by someone else, not ready for a pilot",
  pilot: "Ready for a pilot",
};

/** How many points have reached each level. Each level includes the ones above it. */
export function coverageTotals(points: readonly PointCoverage[]) {
  return {
    total: points.length,
    written: points.filter((p) => p.written).length,
    approved: points.filter((p) => p.approved).length,
    reviewed: points.filter((p) => p.reviewed).length,
    pilotReady: points.filter((p) => p.pilotReady).length,
  };
}

export const COVERAGE_FILTERS = {
  all: "All",
  missing: "Missing",
  repeated: "Counted twice",
  waiting: "Waiting for review",
  outdated: "Out of date",
  reported: "Reported",
  unready: "Approved, not pilot ready",
} as const;
export type CoverageFilter = keyof typeof COVERAGE_FILTERS;

export function inFilter(point: PointCoverage, filter: CoverageFilter): boolean {
  if (filter === "all") return true;
  if (filter === "reported") return point.reports > 0;
  const states = point.parts.filter((p) => REQUIRED.includes(p.key)).map((p) => p.state);
  if (filter === "unready") return point.approved && !point.pilotReady;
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
