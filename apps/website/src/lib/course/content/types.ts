import type { LessonBlock, QuickSection } from "../lessons/types";
import type { ChoiceQuestion, NumberQuestion } from "../questions/types";

// One piece of a course that a reviewer approves by itself: a lesson section
// or a question. Client-safe, but the bodies hold answers, so only staff pages
// may receive them.

export const ITEM_KINDS = ["section", "question"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export type SectionBody = {
  /** The question a whole lesson opens with. Only on its first section. */
  opening?: string;
  blocks: LessonBlock[];
  quick: { points: string[]; trap: string; recall: QuickSection["recall"] };
};

type Written = "skill" | "points" | "difficulty" | "marks" | "prompt" | "graph" | "chart" | "reveal" | "hint" | "right" | "solution" | "explain";
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** A question without its identity, revision or review, which the item holds. */
export type QuestionBody = Mutable<
  | Pick<ChoiceQuestion, Written | "format" | "answer" | "choices" | "ordered">
  | Pick<NumberQuestion, Written | "format" | "answer" | "units" | "slips" | "otherwise">
> & {
  /** The sum behind a number answer, such as "(600-200)/80". Checked by our calculator, for staff only. */
  sum?: string;
};

export type Body = SectionBody | QuestionBody;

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

export type Revision = {
  revision: number;
  body: Body;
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

export type EventType =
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

export type Draft = { body: Body; base: number; by: Person; at: Date; note: string; source: string; origin: Origin };

export type Approval = { revision: number; by: Person; at: Date };

/** One item with everything that ever happened to it. Changed only through `workflow`. */
export type Item = {
  _id: string;
  course: string;
  topicId: string;
  kind: ItemKind;
  /** Section or question ID. Never reused. */
  ref: string;
  /** Goes up with every change, so nobody acts on a page they opened earlier. */
  version: number;
  revisions: Revision[];
  /** The revision waiting for a decision, or sent back. */
  review: { revision: number; status: "waiting" | "sent_back" } | null;
  /** Every approval, oldest first. The last is what students get. */
  approvals: Approval[];
  draft: Draft | null;
  /** Taking out a revision takes out the ones before it too. */
  hidden: { revision: number; reason: string; by: Person; at: Date }[];
  history: ItemEvent[];
};

export type Status = "hidden" | "sent_back" | "waiting" | "draft" | "approved";

export const latestRevision = (item: Pick<Item, "revisions">) => Math.max(0, ...item.revisions.map((r) => r.revision));
export const liveRevision = (item: Pick<Item, "approvals">) => item.approvals.at(-1)?.revision ?? null;
export const revisionOf = (item: Pick<Item, "revisions">, revision: number) =>
  item.revisions.find((r) => r.revision === revision) ?? null;
/** The highest revision taken out, or 0. */
export const hiddenUpTo = (item: Pick<Item, "hidden">) => Math.max(0, ...item.hidden.map((h) => h.revision));

/** What students get: the last approval or, only while the local pilot is on, our first draft. */
export const shownRevision = (item: Pick<Item, "approvals" | "revisions">) =>
  liveRevision(item) ?? item.revisions.find((r) => r.origin === "code")?.revision ?? null;

/** Whether what students would get now has been taken out. */
export function isHidden(item: Pick<Item, "hidden" | "approvals" | "revisions">) {
  const shown = shownRevision(item);
  return shown !== null && hiddenUpTo(item) >= shown;
}

/** The one thing staff most need to know about an item. */
export function statusOf(item: Item): Status {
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
export const CHECKLIST: Record<ItemKind, readonly string[]> = {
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
