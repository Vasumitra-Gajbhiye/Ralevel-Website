import type { FigureRecord } from "./figure";
import type { TopicPlan } from "./plan";
import type { LessonBlock, QuickSection } from "../lessons/types";
import type { ChoiceQuestion, NumberQuestion } from "../questions/types";

// One piece of a course that a reviewer approves by itself: a plan, section,
// question or figure. Client-safe, but the bodies hold answers, so only staff pages
// may receive them.

export const ITEM_KINDS = ["section", "question", "plan", "figure"] as const;
export type ActiveItemKind = (typeof ITEM_KINDS)[number];

export type ItemBodies = { section: SectionBody; question: QuestionBody; plan: TopicPlan; figure: FigureRecord };
export type ItemKind = keyof ItemBodies;

export type SectionBody = {
  /** The question a whole lesson opens with. Only on its first section. */
  opening?: string;
  blocks: LessonBlock[];
  quick: { points: string[]; trap: string; recall: QuickSection["recall"]; figure?: QuickSection["figure"] };
};

type Written = "skill" | "points" | "difficulty" | "marks" | "prompt" | "picture" | "graph" | "chart" | "reveal" | "hint" | "right" | "solution" | "explain";
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** A question without its identity, revision or review, which the item holds. */
export type QuestionBody = Mutable<
  | Pick<ChoiceQuestion, Written | "format" | "answer" | "choices" | "ordered">
  | Pick<NumberQuestion, Written | "format" | "answer" | "units" | "slips" | "otherwise">
> & {
  /** The sum behind a number answer, such as "(600-200)/80". Checked by our calculator, for staff only. */
  sum?: string;
};

export type Body = ItemBodies[ActiveItemKind];

export type Person = { userId: string; name: string };

/** An answer worked out without seeing ours. */
export type BlindSolution = {
  by: string;
  answer: string;
  working: string;
  agrees: boolean;
  /** Anything the solver wasn't sure about. */
  concerns: string[];
};

/** How a revision was made. Never says whether it is right. */
export type Origin = "code" | "person" | "ai";

export type Revision<K extends ItemKind = ActiveItemKind> = {
  revision: number;
  body: ItemBodies[K];
  by: Person;
  at: Date;
  origin: Origin;
  /** What changed, for the reviewer. */
  note: string;
  /** Where the Physics was checked, such as a syllabus page. */
  source: string;
  /** The earlier revision this repeats. */
  restores?: number;
  blind?: BlindSolution;
};

/**
 * A reviewer's signed note about one exact revision. It stops counting the
 * moment students get a different revision, so it can never vouch for text the
 * reviewer didn't read.
 *
 * independent: someone who didn't write the revision checked it themselves.
 * distinct: this question is a different question from `about`, not the same one with new numbers.
 * shared: the lesson block `about` really does teach more than one syllabus point.
 */
export const NOTE_KINDS = ["independent", "distinct", "shared"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export type ReviewNote = {
  revision: number;
  kind: NoteKind;
  /** distinct: the other question's ID. shared: the block's ID. */
  about?: string;
  /** distinct: the other question's revision when this was written. */
  aboutRevision?: number;
  note: string;
  by: Person;
  at: Date;
  seconds?: number;
};

export type EventType =
  | "noted"
  | "drafted"
  | "discarded"
  | "submitted"
  | "changes_requested"
  | "approved"
  | "restored"
  | "hidden"
  | "shown";

export type ItemEvent = {
  type: EventType;
  revision: number;
  by: Person;
  at: Date;
  note?: string;
  reasons?: string[];
  /** The revision students had before this. */
  previous?: number | null;
  /** Time the reviewer spent on the page, in seconds. */
  seconds?: number;
  /** The reviewer also wrote this revision. */
  own?: boolean;
};

export type Draft<K extends ItemKind = ActiveItemKind> = { body: ItemBodies[K]; base: number; by: Person; at: Date; note: string; source: string; origin: Origin };

export type Approval = { revision: number; by: Person; at: Date };

/** One item with everything that ever happened to it. Changed only through `workflow`. */
export type Item<K extends ItemKind = ActiveItemKind> = {
  _id: string;
  course: string;
  topicId: string;
  kind: K;
  /** Topic ID for a plan, otherwise the item’s ID. Never reused. */
  ref: string;
  /** Goes up with every change, so nobody acts on a page they opened earlier. */
  version: number;
  revisions: Revision<K>[];
  /** The revision waiting for a decision, or sent back. */
  review: { revision: number; status: "waiting" | "sent_back" } | null;
  /** Every approval, oldest first. The last is what students get. */
  approvals: Approval[];
  draft: Draft<K> | null;
  /** Taking out a revision takes out the ones before it too. */
  hidden: { revision: number; reason: string; by: Person; at: Date }[];
  history: ItemEvent[];
  /** Absent on items saved before notes existed. */
  notes?: ReviewNote[];
};

export type Status = "hidden" | "sent_back" | "waiting" | "draft" | "approved" | "empty";

export const latestRevision = (item: Pick<Item, "revisions">) => Math.max(0, ...item.revisions.map((r) => r.revision));
export const liveRevision = (item: Pick<Item, "approvals">) => item.approvals.at(-1)?.revision ?? null;
export const revisionOf = (item: Pick<Item, "revisions">, revision: number) =>
  item.revisions.find((r) => r.revision === revision) ?? null;
/** The highest revision taken out, or 0. */
export const hiddenUpTo = (item: Pick<Item, "hidden">) => Math.max(0, ...item.hidden.map((h) => h.revision));

/**
 * What students get: the last approval or, only while the local pilot is on,
 * our draft from the code. The code can hold two drafts of one item (a
 * question whose marking rule was restated, a lesson section that was
 * rewritten), and students are given the newer. This must name that one:
 * hiding the older would leave the newer in front of students.
 */
export const shownRevision = (item: Pick<Item, "approvals" | "revisions">) =>
  liveRevision(item) ?? item.revisions.findLast((r) => r.origin === "code")?.revision ?? null;

/** Whether what students would get now has been taken out. */
export function isHidden(item: Pick<Item, "hidden" | "approvals" | "revisions">) {
  const shown = shownRevision(item);
  return shown !== null && hiddenUpTo(item) >= shown;
}

/**
 * Who wrote the words of a revision. A restored revision repeats an earlier
 * one, so its writer is whoever wrote that, not whoever pressed Restore.
 */
export function writerOf(item: Pick<Item, "revisions">, revision: number): string | null {
  const found = revisionOf(item, revision);
  if (!found) return null;
  return found.restores && found.restores !== revision ? (writerOf(item, found.restores) ?? found.by.userId) : found.by.userId;
}

/** Everyone who has approved or independently checked exactly this text. */
export function reviewersOf(item: Pick<Item, "revisions" | "approvals" | "notes">, revision: number): string[] {
  const found = revisionOf(item, revision);
  if (!found) return [];
  const own = [
    ...item.approvals.filter((a) => a.revision === revision).map((a) => a.by.userId),
    ...(item.notes ?? []).filter((n) => n.kind === "independent" && n.revision === revision).map((n) => n.by.userId),
  ];
  const earlier = found.restores && found.restores !== revision ? reviewersOf(item, found.restores) : [];
  return [...new Set([...own, ...earlier])];
}

/**
 * Whether what students get has been checked by someone who didn't write it.
 * It says nothing about that person's qualification: no code can.
 */
export function independentlyReviewed(item: Pick<Item, "revisions" | "approvals" | "notes">): boolean {
  const live = liveRevision(item);
  if (live === null) return false;
  const writer = writerOf(item, live);
  return reviewersOf(item, live).some((id) => id !== writer);
}

/** A reviewer's notes that still apply: the ones about the revision students get now. */
export const liveNotes = (item: Pick<Item, "approvals" | "notes">, kind: NoteKind): ReviewNote[] =>
  (item.notes ?? []).filter((n) => n.kind === kind && n.revision === liveRevision(item));

/** Someone has started changing it, or a change is waiting for a decision. */
export const hasPendingEdit = (item: Pick<Item, "draft" | "review">) => !!item.draft || item.review !== null;

/** The one thing staff most need to know about an item. */
export function statusOf(item: Item): Status {
  // A section named by an approved plan exists before anyone has written in it.
  if (!item.revisions.length && !item.draft) return "empty";
  if (item.review?.status === "sent_back" && !item.draft) return "sent_back";
  if (item.review?.status === "waiting") return "waiting";
  if (item.draft) return "draft";
  if (isHidden(item)) return "hidden";
  return "approved";
}

export const STATUS_LABELS: Record<Status, string> = {
  hidden: "Hidden from students",
  sent_back: "Needs changes",
  waiting: "Waiting for review",
  draft: "Draft",
  approved: "Approved",
  empty: "Not written",
};

export const REASONS = {
  "wrong-physics": "Wrong Physics",
  "wrong-answer": "Wrong answer or marking",
  "wrong-solution": "Wrong solution",
  ambiguous: "More than one answer fits",
  unclear: "Unclear wording",
  diagram: "Diagram or graph",
  "out-of-scope": "Not in this syllabus",
  typo: "Typo",
} as const;
export type Reason = keyof typeof REASONS;

/** What a reviewer confirms before approving. */
export const CHECKLIST: Record<ActiveItemKind, readonly string[]> = {
  plan: ["The sections cover the syllabus and each part teaches one idea", "The checks and reserves match the skills"],
  figure: ["The drawing matches the Physics and its description", "Labels and units are clear and correct"],
  question: [
    "I worked it out myself and got the same answer",
    "Only one answer can be right, and any valid method reaches it",
    "Signs, units and significant figures are right",
    "Each reply explains the mistake it is about",
    "It tests its syllabus point and nothing outside it",
  ],
  section: [
    "The Physics is right, and matches the syllabus points",
    "I worked through every example and recall answer",
    "Signs, directions and units are right",
    "Each formula says when it applies",
    "Quick revision agrees with the full notes",
  ],
};
