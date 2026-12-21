// The mistake notebook as a student's browser gets it.

import type { AttemptKind } from "./follow-up";

/** One question the student answered. HTML comes from our own Markdown. */
export type NotebookAnswer = {
  question: string;
  prompt: string;
  /** Their choice as HTML, or what they typed as text. */
  mine: { html: string } | { text: string };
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
  /** Such as "distance and displacement". */
  misconception?: string;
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

export const countOf = (notebook: Notebook | null, ...status: NotebookItem["status"][]) =>
  notebook?.items.filter((item) => status.includes(item.status)).length ?? 0;
