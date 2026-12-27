import type { FigureRef } from "../content/figure";
// The mistake notebook as a student's browser gets it.

import { daysBetween } from "@/lib/study/days";
import type { MotionChart } from "../chart";
import type { MotionGraph } from "../lessons/types";
import { dayWording, type AttemptKind } from "./follow-up";
import { MAX_REVIEW } from "./pick";

/** One question the student answered. HTML comes from our own Markdown. */
export type NotebookAnswer = {
  question: string;
  prompt: string;
  graph?: MotionGraph;
  picture?: FigureRef;
  chart?: MotionChart;
  /** Their choice as HTML, or what they typed as text. */
  mine: { html: string; picture?: FigureRef; chart?: MotionChart } | { text: string };
  correct: boolean;
  hint: boolean;
  kind: AttemptKind;
  day: string;
  /** About the answer they gave. */
  reply: string;
  explain: { title: string; href: string };
};

export type NotebookItem = {
  skill: string;
  /** Such as "areas on velocity–time graphs". */
  title: string;
  topicId: string;
  /** The lesson section it belongs to. */
  section: { title: string; href: string };
  /**
   * - `due`: a new question is ready.
   * - `later`: it will be ready on `due`.
   * - `gap`: there is no new question left. Never counted against the student.
   * - `cleared`: answered right on a later day.
   */
  status: "due" | "later" | "gap" | "cleared";
  due: string;
  missedOn: string;
  clearedOn?: string;
  /** What the latest miss showed. Finishes "You …", such as "mixed up distance and displacement". */
  mixUp?: string;
  hinted?: true;
  /** Whether there is a new question to try before the check is due. */
  more: boolean;
  explain: { title: string; href: string };
  /** Newest first. Only when asked for. */
  answers?: NotebookAnswer[];
};

export type Notebook = {
  /** The student's local day this was worked out for. */
  today: string;
  /** Due first, then later, then the rest. */
  items: NotebookItem[];
  /** New questions answered, and how many were right first time. */
  evidence: { answered: number; right: number };
};

/** Why an idea is back, such as "You mixed up distance and displacement yesterday." */
export function missedWording({ mixUp, title, missedOn }: NotebookItem, today: string) {
  const day = dayWording(missedOn, today);
  // The day goes first when the rest is long, so it can't be read as part of it.
  if (mixUp && mixUp.length > 40) return `${day.replace(/^./, (c) => c.toUpperCase())}, you ${mixUp}.`;
  return `You ${mixUp ?? `missed a question on ${title}`} ${day}.`;
}

/** When a new question on it is due, such as "tomorrow". */
export function dueDayWording(due: string, today: string) {
  const days = daysBetween(today, due);
  return days <= 0 ? "now" : days === 1 ? "tomorrow" : `in ${days} days`;
}

/**
 * The one next step when checks are due, worded the same wherever it is offered.
 * It names the first idea and its own reason, then counts the others, so one
 * mistake is never given as the reason for all of them. The action says
 * exactly what opens: every idea in `batch` has a new question ready.
 */
export function nextCheck(due: readonly NotebookItem[], today: string, max = MAX_REVIEW) {
  const ready = due.filter((item) => item.status === "due");
  const batch = ready.slice(0, max);
  const [first] = batch;
  if (!first) return null;
  const others = ready.length - 1;
  const waiting = ready.length - batch.length;
  const several = batch.length > 1;
  return {
    first,
    batch,
    /** Such as "Review the sign of an acceleration". */
    title: `Review ${first.title}`,
    /** About the first idea only. */
    why: missedWording(first, today),
    /** Such as "3 other ideas due". Null when it is the only one. */
    scope: others ? `${others} other ${others === 1 ? "idea" : "ideas"} due` : null,
    /** What the button does, with the size of what it opens. */
    action: several ? `Check ${batch.length} ideas` : "Try a new question",
    opens: several ? `One new question on each of the ${waiting ? "first " : ""}${batch.length}.` : "One new question on this idea.",
    /** Due as well, but left for the next sitting. */
    waiting,
  };
}

export const countOf = (notebook: Notebook | null, ...status: NotebookItem["status"][]) =>
  notebook?.items.filter((item) => status.includes(item.status)).length ?? 0;
