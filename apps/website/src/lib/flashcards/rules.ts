// Who can do what with a deck. Pure functions: the service enforces them and
// the editor uses them to decide which buttons to show.

import type { DeckAction } from "@/lib/validation/flashcards";
import type { DeckStatus } from "./types";

export type DeckViewer = {
  userId: string;
  /** Has "Flashcard publishing" access (Resource Dep. Head and admins). */
  canPublish: boolean;
};

export type DeckState = {
  status: DeckStatus;
  isLive: boolean;
  everLive: boolean;
  cardCount: number;
  submittedByUserId: string | null;
};

/** Staff can't change a deck while someone is reviewing it. */
export function canEdit(deck: DeckState, viewer: DeckViewer): boolean {
  return viewer.canPublish || deck.status !== "in_review";
}

export function canDelete(deck: DeckState, viewer: DeckViewer): boolean {
  if (viewer.canPublish) return true;
  return !deck.everLive && deck.status !== "in_review";
}

const ACTION_RULES: Record<DeckAction, (deck: DeckState, viewer: DeckViewer) => boolean> = {
  submit: (d, v) =>
    !v.canPublish && (d.status === "draft" || d.status === "changes_requested") && d.cardCount > 0,
  withdraw: (d, v) => d.status === "in_review" && d.submittedByUserId === v.userId,
  request_changes: (d, v) => v.canPublish && d.status === "in_review",
  publish: (d, v) => v.canPublish && d.status !== "published" && d.cardCount > 0,
  unpublish: (d, v) => v.canPublish && d.isLive,
  /** Throw away unpublished edits and go back to what's live. */
  discard: (d, v) => d.isLive && d.status !== "published" && canEdit(d, v),
};

export function canAct(action: DeckAction, deck: DeckState, viewer: DeckViewer): boolean {
  return ACTION_RULES[action](deck, viewer);
}

export const DECK_STATUS_LABELS: Record<DeckStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  changes_requested: "Changes requested",
  published: "Live",
};
