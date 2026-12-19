import { DECK_ACTIONS } from "@/lib/validation/flashcards";
import { describe, expect, it } from "vitest";
import { canAct, canDelete, canEdit, type DeckState } from "../rules";

const deck = (patch: Partial<DeckState> = {}): DeckState => ({
  status: "draft",
  isLive: false,
  everLive: false,
  cardCount: 3,
  submittedByUserId: null,
  ...patch,
});
const staff = { userId: "staff", canPublish: false };
const other = { userId: "other", canPublish: false };
const head = { userId: "head", canPublish: true };
const actions = (state: DeckState, viewer: typeof staff) =>
  DECK_ACTIONS.filter((action) => canAct(action, state, viewer));

describe("deck rules", () => {
  it("sends staff through review and lets heads publish", () => {
    expect(actions(deck(), staff)).toEqual(["submit"]);
    expect(actions(deck(), head)).toEqual(["publish"]);
  });

  it("locks a deck in review for staff", () => {
    const state = deck({ status: "in_review", submittedByUserId: "staff" });
    expect(canEdit(state, staff)).toBe(false);
    expect(canEdit(state, head)).toBe(true);
    expect(actions(state, staff)).toEqual(["withdraw"]);
    expect(actions(state, other)).toEqual([]);
    expect(actions(state, head)).toEqual(["request_changes", "publish"]);
  });

  it("offers nothing to publish on an unchanged live deck", () => {
    const state = deck({ status: "published", isLive: true, everLive: true });
    expect(actions(state, staff)).toEqual([]);
    expect(actions(state, head)).toEqual(["unpublish"]);
  });

  it("lets staff discard edits to a live deck, but not mid-review", () => {
    const edited = deck({ isLive: true, everLive: true });
    expect(actions(edited, staff)).toEqual(["submit", "discard"]);
    expect(canAct("discard", { ...edited, status: "in_review" }, staff)).toBe(false);
  });

  it("won't submit or publish an empty deck", () => {
    expect(actions(deck({ cardCount: 0 }), staff)).toEqual([]);
    expect(actions(deck({ cardCount: 0 }), head)).toEqual([]);
  });

  it("only lets reviewers delete decks students have used", () => {
    expect(canDelete(deck(), staff)).toBe(true);
    expect(canDelete(deck({ status: "in_review" }), staff)).toBe(false);
    expect(canDelete(deck({ everLive: true }), staff)).toBe(false);
    expect(canDelete(deck({ everLive: true }), head)).toBe(true);
  });
});
