// What each student has learned and what they should see next. `userId` is the
// UserData id. Only cards in a live deck count: a removed card keeps its row,
// so progress is still there if the card or deck comes back.

import connectDB from "@/lib/mongodb";
import type { ReviewInput } from "@/lib/validation/flashcards";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardProgress from "@/models/flashcardProgress";
import mongoose from "mongoose";
import { toCard } from "./cards";
import { applyRating, dueBy, type Schedule } from "./schedule";
import type { Rating } from "./session";
import type { LiveDeck, StudyCard } from "./types";

/** New cards introduced in one sitting. */
export const NEW_CARDS = 20;
/** Cards in one sitting of the all-decks review. */
export const REVIEW_CARDS = 100;

type Row = Schedule & {
  _id: mongoose.Types.ObjectId;
  deckId: mongoose.Types.ObjectId;
  cardId: string;
};
type DueRow = { deckId: string; cardId: string };

const DAY = 24 * 60 * 60 * 1000;
const keyOf = (deckId: unknown, cardId: string) => `${deckId}:${cardId}`;

/** Every due card that is still live, longest overdue first. */
async function findDue(userId: string): Promise<DueRow[]> {
  await connectDB();
  const rows = await FlashcardProgress.find(
    { userId, due: { $lte: dueBy() } },
    { _id: 0, deckId: 1, cardId: 1 },
  )
    .sort({ due: 1 })
    .lean<Pick<Row, "deckId" | "cardId">[]>();
  const live = await findLiveCardKeys(rows.map((row) => String(row.deckId)));
  return rows
    .filter((row) => live.has(keyOf(row.deckId, row.cardId)))
    .map((row) => ({ deckId: String(row.deckId), cardId: row.cardId }));
}

async function findLiveCardKeys(deckIds: string[]): Promise<Set<string>> {
  if (deckIds.length === 0) return new Set();
  const decks = await FlashcardDeck.find(
    { _id: { $in: [...new Set(deckIds)] }, live: { $ne: null } },
    { "live.cards.id": 1 },
  ).lean<{ _id: unknown; live: { cards: { id: string }[] } }[]>();
  return new Set(decks.flatMap((deck) => deck.live.cards.map((card) => keyOf(deck._id, card.id))));
}

export const countDue = async (userId: string) => (await findDue(userId)).length;

/** The next sitting of due cards, from every deck. */
export async function getReviewCards(userId: string): Promise<StudyCard[]> {
  const due = (await findDue(userId)).slice(0, REVIEW_CARDS);
  if (due.length === 0) return [];
  const decks = await FlashcardDeck.find(
    { _id: { $in: [...new Set(due.map((row) => row.deckId))] }, live: { $ne: null } },
    { "live.cards": 1 },
  ).lean<{ _id: unknown; live: { cards: StudyCard[] } }[]>();
  const cards = new Map(
    decks.flatMap((deck) =>
      deck.live.cards.map((card): [string, StudyCard] => [
        keyOf(deck._id, card.id),
        { ...toCard(card), deckId: String(deck._id) },
      ]),
    ),
  );
  return due.flatMap((row) => cards.get(keyOf(row.deckId, row.cardId)) ?? []);
}

/** The next sitting with one deck: due cards first, then some new ones. */
export async function getDeckCards(userId: string, deck: LiveDeck): Promise<StudyCard[]> {
  await connectDB();
  const rows = await FlashcardProgress.find(
    { deckId: deck.id, userId },
    { _id: 0, cardId: 1, due: 1 },
  ).lean<Pick<Row, "cardId" | "due">[]>();
  const dueAt = new Map(rows.map((row) => [row.cardId, row.due.getTime()]));
  const limit = dueBy().getTime();

  const due = deck.cards
    .filter((card) => (dueAt.get(card.id) ?? Infinity) <= limit)
    .sort((a, b) => dueAt.get(a.id)! - dueAt.get(b.id)!);
  const fresh = deck.cards.filter((card) => !dueAt.has(card.id)).slice(0, NEW_CARDS);
  return [...due, ...fresh].map((card) => ({ ...card, deckId: deck.id }));
}

/**
 * Saves a batch of ratings. Safe to repeat: a rating that was already counted
 * is ignored, and so is one for a card that is no longer live. Returns when
 * each rating that moved a schedule was given, for counting activity: a
 * retried batch returns nothing.
 */
export async function saveReviews(
  userId: string,
  reviews: ReviewInput[],
  now = new Date(),
): Promise<Date[]> {
  await connectDB();
  const live = await findLiveCardKeys(reviews.map((review) => review.deckId));
  const valid = reviews
    .filter((review) => live.has(keyOf(review.deckId, review.cardId)))
    // The browser's clock can be wrong, so keep times within the last day.
    .map((review) => ({
      ...review,
      at: new Date(Math.min(now.getTime(), Math.max(now.getTime() - DAY, review.at))),
    }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  if (valid.length === 0) return [];

  const rows = await FlashcardProgress.find({
    userId,
    deckId: { $in: [...new Set(valid.map((review) => review.deckId))] },
    cardId: { $in: [...new Set(valid.map((review) => review.cardId))] },
  }).lean<Row[]>();
  const saved = new Map(rows.map((row) => [keyOf(row.deckId, row.cardId), row]));

  const next = new Map<
    string,
    {
      deckId: string;
      cardId: string;
      schedule: Schedule;
      rating: Rating;
      ats: Date[];
    }
  >();
  for (const { deckId, cardId, rating, at } of valid) {
    const key = keyOf(deckId, cardId);
    const pending = next.get(key);
    const current: Schedule | null = pending?.schedule ?? saved.get(key) ?? null;
    const schedule = applyRating(current, rating, at);
    if (schedule === current) continue;
    next.set(key, {
      deckId,
      cardId,
      schedule,
      rating,
      ats: [...(pending?.ats ?? []), at],
    });
  }
  if (next.size === 0) return [];

  // If another tab saved the same card first, its rating stands: the update
  // matches nothing, or the insert hits the unique index.
  const writes = [...next].map(([key, { deckId, cardId, schedule, rating }]) => {
    const row = saved.get(key);
    const fields = { ...schedule, lastRating: rating };
    return row
      ? {
          updateOne: {
            filter: { _id: row._id, lastReview: row.lastReview },
            update: { $set: fields },
          },
        }
      : { insertOne: { document: { userId, deckId, cardId, ...fields } } };
  });
  const ats = [...next.values()].map((write) => write.ats);
  const updates = writes.flatMap((write, index) => ("updateOne" in write ? [index] : []));
  let failed = new Set<number>();
  let matched: number;
  try {
    matched = (await FlashcardProgress.bulkWrite(writes, { ordered: false })).matchedCount;
  } catch (error) {
    if (!onlyDuplicates(error)) throw error;
    const bulkError = error as mongoose.mongo.MongoBulkWriteError;
    failed = new Set([bulkError.writeErrors].flat().map((writeError) => writeError.index));
    matched = bulkError.result.matchedCount;
  }
  // Which update lost a race isn't reported, only how many, so take the
  // latest ratings among the updates off the count.
  const missed = updates.length - matched;
  const lost = new Set(
    updates.toSorted((a, b) => latest(ats[b]) - latest(ats[a])).slice(0, Math.max(0, missed)),
  );
  return ats.flatMap((times, index) => (failed.has(index) || lost.has(index) ? [] : times));
}

const latest = (times: Date[]) => Math.max(...times.map((at) => at.getTime()));

function onlyDuplicates(error: unknown): boolean {
  if (!(error instanceof mongoose.mongo.MongoBulkWriteError)) return false;
  return [error.writeErrors].flat().every((writeError) => writeError.code === 11000);
}
