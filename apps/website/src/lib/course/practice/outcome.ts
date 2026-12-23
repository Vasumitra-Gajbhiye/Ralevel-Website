// What one set changed in the mistake notebook, and why. Pure and client-safe.
// It reads the notebook the server worked out from the student's answers, so
// the results page can never say more than the notebook does.

import { dueDayWording, type Notebook, type NotebookItem } from "./notebook-types";
import type { PracticeSession } from "./session";

export type OutcomeLine = {
  /**
   * - `cleared`: a check that was due, answered right without the hint.
   * - `hinted`: right, but with the hint open, so it is checked once more.
   * - `later`: missed, with a new question ready on a later day.
   * - `ready`: a new question is ready now.
   * - `gap`: missed, and no new question is left. Never offered as if one were.
   */
  kind: "cleared" | "hinted" | "later" | "ready" | "gap";
  /** Such as "New question tomorrow". */
  label: string;
  items: NotebookItem[];
  /** Why these ideas are where they are, in a sentence. */
  why: string;
};

/** The ideas this set touched, grouped by what happened to them. Empty when it changed nothing. */
export function setOutcome(notebook: Notebook, session: PracticeSession): OutcomeLine[] {
  const { today } = notebook;
  const answered = session.items.filter((item) => item.attempt && !item.withdrawn);
  const inSet = (item: NotebookItem) => answered.some((i) => i.skill === item.skill);
  // An extra question answered right, straight after the miss. It reads as a recovery, and isn't one yet.
  const recovered = (item: NotebookItem) => answered.some((i) => i.skill === item.skill && i.retryOf && i.attempt?.correct);
  const open = notebook.items.filter((item) => item.status !== "cleared" && inSet(item));
  const lines: OutcomeLine[] = [];

  const cleared = notebook.items.filter(
    (item) => item.status === "cleared" && item.clearedOn === today && answered.some((i) => i.review && i.skill === item.skill),
  );
  if (cleared.length) {
    lines.push({ kind: "cleared", label: "Cleared", items: cleared, why: "Right on a new question, without the hint, on a later day than the miss." });
  }

  // Each idea is said to come back on its own day.
  const waiting = open.filter((item) => item.status === "later");
  for (const due of [...new Set(waiting.map((item) => item.due))].sort()) {
    const label = `New question ${dueDayWording(due, today)}`;
    const hinted = waiting.filter((item) => item.due === due && item.hinted);
    if (hinted.length) {
      lines.push({
        kind: "hinted",
        label,
        items: hinted,
        why: `Right with the hint open. A right answer without the hint is what clears ${hinted.length === 1 ? "it" : "them"}.`,
      });
    }
    const missed = waiting.filter((item) => item.due === due && !item.hinted);
    if (missed.length) {
      lines.push({
        kind: "later",
        label,
        items: missed,
        why: missed.some(recovered)
          ? "An extra question straight after a miss is practice. A new one on a later day shows what you’ve remembered."
          : "A day’s gap shows what you’ve remembered.",
      });
    }
  }

  const ready = open.filter((item) => item.status === "due");
  if (ready.length) lines.push({ kind: "ready", label: "New question ready now", items: ready, why: "A repeat is practice. Only a new question can clear it." });

  const gap = open.filter((item) => item.status === "gap");
  if (gap.length) {
    lines.push({
      kind: "gap",
      label: "No new question yet",
      items: gap,
      why: `You’ve answered every question we have on ${gap.length === 1 ? "this" : "these"}. ${gap.length === 1 ? "It stays" : "They stay"} on your list, and nothing counts against you.`,
    });
  }
  return lines;
}

/** How many ideas from this set are still on the list. */
export const stillOpen = (lines: readonly OutcomeLine[]) =>
  lines.filter((line) => line.kind !== "cleared").reduce((sum, line) => sum + line.items.length, 0);
