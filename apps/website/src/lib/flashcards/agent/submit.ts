// Gets decks to a person. A deck is sent for review once its work is finished
// and every card the agent wrote has passed a check, by comparing the deck as
// it is now, so a run that was cut off can't leave a finished deck behind.

import connectDB from "@/lib/mongodb";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardTask from "@/models/flashcardTask";
import mongoose from "mongoose";
import { diffCards } from "../diff";
import { FlashcardError } from "../errors";
import { canAct, canEdit, type DeckState } from "../rules";
import { dropCards, getDeck, runDeckAction } from "../service";
import { plainPreview } from "../text";
import type { AdminDeck, Card } from "../types";
import { cardVersion } from "../version";
import { DUET_ACTOR } from "./actor";
import { findActivePlan, writeKey } from "./plans";
import { questionOnly } from "./quality";
import {
  cardState,
  failureNote,
  getCardRecords,
  MAX_FAILURES,
  writeBehind,
  type CardRecord,
  type CardState,
} from "./records";

export type TrackedCard = {
  card: Card;
  version: string;
  record: CardRecord | undefined;
  state: CardState;
  /** It failed, and a person has edited it since the agent did, so it's theirs to fix. */
  held: boolean;
};

export type TrackedDeck = {
  deck: AdminDeck;
  duet: { planId?: string; topicId?: string; submitWhenChecked?: boolean };
  cards: TrackedCard[];
};

export function trackCards(deck: AdminDeck, records: Map<string, CardRecord>): TrackedCard[] {
  const live = new Map(deck.live?.cards.map((card) => [card.id, cardVersion(card)]));
  return deck.cards.map((card) => {
    const version = cardVersion(card);
    const record = records.get(card.id);
    const state = cardState(record, version, live.get(card.id));
    const held = state === "failed" && !writeBehind(record!, version);
    return { card, version, record, state, held };
  });
}

/** Null when the deck is gone. */
export async function trackDeck(deckId: string): Promise<TrackedDeck | null> {
  try {
    const [deck, records, doc] = await Promise.all([
      getDeck(deckId),
      getCardRecords(deckId),
      FlashcardDeck.findById(deckId, { duet: 1 }).lean<{ duet?: TrackedDeck["duet"] } | null>(),
    ]);
    return { deck, duet: doc?.duet ?? {}, cards: trackCards(deck, records) };
  } catch (error) {
    if (error instanceof FlashcardError && error.status === 404) return null;
    throw error;
  }
}

/** Decks the agent has a part in and that can be edited now. */
export async function openDecks(): Promise<TrackedDeck[]> {
  await connectDB();
  const touched = await FlashcardCardRecord.distinct("deckId");
  const docs = await FlashcardDeck.find(
    {
      status: { $in: ["draft", "changes_requested"] },
      $or: [
        { _id: { $in: touched.filter((id) => mongoose.Types.ObjectId.isValid(id)) } },
        { "createdBy.userId": DUET_ACTOR.userId },
        { "submittedBy.userId": DUET_ACTOR.userId },
        { "duet.submitWhenChecked": true },
      ],
    },
    { _id: 1 },
  )
    .sort({ updatedAt: 1 })
    .lean<{ _id: unknown }[]>();
  const decks = await Promise.all(docs.map(({ _id }) => trackDeck(String(_id))));
  return decks.filter((deck) => deck !== null);
}

export const deckState = (deck: AdminDeck): DeckState => ({
  status: deck.status,
  isLive: deck.isLive,
  everLive: deck.everLive,
  cardCount: deck.cardCount,
  submittedByUserId: deck.submittedBy?.userId ?? null,
});

/* --------------------------- Requests for changes ------------------------- */

/**
 * The key of the task for a reviewer's request, if it's the agent's to deal
 * with. The time is part of it, so one request is handed out once.
 */
export function reviseKey({ status, submittedBy, history, id }: AdminDeck): string | null {
  if (status !== "changes_requested" || submittedBy?.userId !== DUET_ACTOR.userId) return null;
  return `revise:${id}:${requestedAt(history).getTime()}`;
}

export const requestedAt = (history: AdminDeck["history"]): Date =>
  new Date(history.findLast(({ type }) => type === "changes_requested")?.at ?? 0);

/* -------------------------------- Submitting ------------------------------ */

function differsFromLive({ live, cards, ...deck }: AdminDeck): boolean {
  if (!live) return true;
  const { changes, removed } = diffCards(live.cards, cards);
  return (
    removed.length > 0 ||
    [...changes.values()].some(Boolean) ||
    live.cards.some((card, index) => card.id !== cards[index]?.id) ||
    (["title", "description", "board", "level", "topic"] as const).some(
      (field) => live[field] !== deck[field],
    )
  );
}

/**
 * The note to submit with, or null when nothing says the deck is finished. A
 * plan's deck sends itself once; after that it takes a finished revision or
 * someone asking, because the edits could be a person's half-done work.
 */
async function finishedNote({ deck, duet }: TrackedDeck): Promise<string | null> {
  if (duet.submitWhenChecked) return "";
  const revision = reviseKey(deck);
  const firstTime =
    duet.planId &&
    deck.status === "draft" &&
    !deck.everLive &&
    !deck.history.some(({ type }) => type === "submitted");
  const key = revision ?? (firstTime ? writeKey(duet.planId!, duet.topicId ?? "") : null);
  if (!key) return null;
  const task = await FlashcardTask.findOne({ key, state: "done" }, { notes: 1 }).lean<{
    notes: string;
  } | null>();
  return task ? task.notes : null;
}

const isClear = ({ state }: TrackedCard) => state !== "unchecked" && state !== "failed";

async function submitDeck({ deck }: TrackedDeck, note: string): Promise<boolean> {
  try {
    // The revision is the one the checks were compared with, so any change
    // since then refuses this. The next run tries again.
    await runDeckAction(deck.id, { action: "submit", revision: deck.revision, note }, DUET_ACTOR);
    return true;
  } catch (error) {
    if (error instanceof FlashcardError) return false;
    throw error;
  }
}

/** Takes out cards that failed after two fixes. A live one goes back to its live version. */
async function dropFailures({ deck, cards }: TrackedDeck): Promise<boolean> {
  const failed = cards.filter(
    ({ state, held, record }) =>
      state === "failed" && !held && (record!.failures ?? 0) >= MAX_FAILURES,
  );
  if (failed.length === 0) return false;
  const live = new Set(deck.live?.cards.map(({ id }) => id));
  return removeCards(
    deck,
    failed.map(({ card, version, record }) => ({
      card,
      version,
      reason: `Failed ${MAX_FAILURES} checks. ${failureNote(record)}`,
    })),
    failed
      .map(({ card, record }) => {
        const what = live.has(card.id) ? "Put back the live version of" : "Removed";
        return `${what} "${plainPreview(questionOnly(card)).slice(0, 120)}" after ${MAX_FAILURES} failed checks. ${failureNote(record)}`;
      })
      .join("\n"),
  );
}

/**
 * The reason goes on the record first. It means nothing while the card is still
 * there, and afterwards it stops the same point being written over and over.
 */
export async function removeCards(
  deck: AdminDeck,
  drops: { card: Card; version: string; reason: string }[],
  note: string,
): Promise<boolean> {
  await Promise.all(
    drops.map(({ card, reason }) =>
      FlashcardCardRecord.updateOne(
        { deckId: deck.id, cardId: card.id },
        { $set: { dropped: reason.slice(0, 2000) } },
      ),
    ),
  );
  try {
    await dropCards(
      deck.id,
      drops.map(({ card, version }) => ({ cardId: card.id, version })),
      DUET_ACTOR,
      note.slice(0, 3000),
    );
  } catch (error) {
    if (error instanceof FlashcardError) return false;
    throw error;
  }
  // A card that went back to its live version starts afresh.
  const live = deck.live?.cards.map(({ id }) => id) ?? [];
  await FlashcardCardRecord.updateMany(
    { deckId: deck.id, cardId: { $in: drops.map(({ card }) => card.id).filter((id) => live.includes(id)) } },
    { $set: { failures: 0, dropped: "" } },
  );
  return true;
}

/** Does whatever the deck is ready for. Safe to call at any time. */
export async function settleDeck(tracked: TrackedDeck | null): Promise<{ submitted: boolean; changed: boolean }> {
  const nothing = { submitted: false, changed: false };
  if (!tracked || !canEdit(deckState(tracked.deck), DUET_ACTOR)) return nothing;

  const changed = await dropFailures(tracked);
  const current = changed ? await trackDeck(tracked.deck.id) : tracked;
  if (!current) return { submitted: false, changed };
  const ready =
    current.cards.every(isClear) &&
    canAct("submit", deckState(current.deck), DUET_ACTOR) &&
    differsFromLive(current.deck);
  const note = ready ? await finishedNote(current) : null;
  const submitted = note !== null && (await submitDeck(current, note));
  return { submitted, changed: changed || submitted };
}

export async function maybeSubmit(deckId: string): Promise<boolean> {
  return (await settleDeck(await trackDeck(deckId))).submitted;
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** For chat: submit now, or as soon as the checks have passed. */
export async function submitForReview(deckId: string) {
  let deck = await trackDeck(deckId);
  if (!deck) throw new FlashcardError(404, "Deck not found");
  if (deck.deck.status === "in_review") {
    throw new FlashcardError(409, "This deck is already in review.");
  }
  if (await dropFailures(deck)) deck = (await trackDeck(deckId)) ?? deck;
  if (!canAct("submit", deckState(deck.deck), DUET_ACTOR) || !differsFromLive(deck.deck)) {
    throw new FlashcardError(
      409,
      "There's nothing to submit. A deck needs at least one card, and something that isn't live yet.",
    );
  }

  const waiting = deck.cards.filter((card) => !isClear(card));
  if (waiting.length === 0) {
    if (await submitDeck(deck, "")) return { submitted: true, status: "in_review" };
    throw new FlashcardError(409, "The deck changed just now, so it wasn't submitted. Try once more.");
  }

  // Not in review any more, or not yet: a deck a person just submitted stays as it is.
  await FlashcardDeck.updateOne(
    { _id: deckId, status: { $in: ["draft", "changes_requested"] } },
    { $set: { "duet.submitWhenChecked": true } },
  );
  const held = waiting.filter((card) => card.held).length;
  const paused = deck.duet.planId && !(await findActivePlan(deck.duet.planId));
  return {
    submitted: false,
    status: deck.deck.status,
    waitingFor: `${count(waiting.length, "card")} to pass a check`,
    next: [
      "It will be submitted by itself once every card has passed. A different run has to check them, which happens on the routine.",
      held ? `${count(held, "card")} failed after a person edited them, so a person has to fix them.` : "",
      paused ? "This deck's plan is paused, so nothing is checked until it's resumed." : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/* --------------------------------- Held decks ----------------------------- */

export type HeldDeck = { id: string; title: string; subjectName: string; reason: string };

/** Decks that won't move until a person does something, and why. */
export async function listHeldDecks(): Promise<HeldDeck[]> {
  const held: HeldDeck[] = [];
  for (const tracked of await openDecks()) {
    const { deck, cards } = tracked;
    const theirs = cards.filter((card) => card.held);
    let reason = "";
    if (theirs.length) {
      reason = theirs
        .map(({ card, record }) => {
          const number = deck.cards.findIndex(({ id }) => id === card.id) + 1;
          return `Card ${number} failed its check after someone edited it. ${failureNote(record)}`;
        })
        .join("\n");
    } else if (
      (deck.cardCount === 0 || !differsFromLive(deck)) &&
      (await finishedNote(tracked)) !== null
    ) {
      reason = deck.cardCount
        ? "Nothing differs from the live deck any more, so there's nothing to review."
        : "Every card was removed, so there's nothing to review.";
    }
    if (reason) held.push({ id: deck.id, title: deck.title, subjectName: deck.subjectName, reason });
  }
  return held;
}
