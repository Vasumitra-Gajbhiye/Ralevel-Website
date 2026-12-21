// What a student has learned, for showing progress. Read-only: scheduling and
// saving stay in ./progress. Only live cards count, so a removed card can't
// push a deck past 100%.

import connectDB from "@/lib/mongodb";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardProgress from "@/models/flashcardProgress";
import { dueBy } from "./schedule";
import type { Rating } from "./session";
import type { LiveDeck } from "./types";

const DAY = 24 * 60 * 60 * 1000;
/** Cards next due further away than this are mastered. */
const MASTERED_AFTER = 21 * DAY;

type LearnedFields = { lastRating?: Rating | null; interval: number };

/**
 * Rated Almost or Got it at least once and not forgotten since. Rows saved
 * before `lastRating` existed are judged by their interval: Forgot always
 * gives one day, Almost or Got it on a new card two or more.
 */
export const isLearned = (row: LearnedFields): boolean =>
  row.lastRating ? row.lastRating !== "forgot" : row.interval > 1;

/** Not shown to students yet. */
export const isMastered = (row: { due: Date }, now = new Date()): boolean =>
  row.due.getTime() - now.getTime() > MASTERED_AFTER;

export type DeckProgress = {
  /** Whether the student has rated any card in the deck. */
  started: boolean;
  learned: number;
  due: number;
  total: number;
};

type ProgressRow = LearnedFields & { deckId: unknown; cardId: string; due: Date };

const PROJECTION = { _id: 0, deckId: 1, cardId: 1, due: 1, interval: 1, lastRating: 1 };

function summarize(rows: ProgressRow[], cardIds: ReadonlySet<string>, now: Date): DeckProgress {
  const limit = dueBy(now).getTime();
  const live = rows.filter((row) => cardIds.has(row.cardId));
  return {
    started: live.length > 0,
    learned: live.filter(isLearned).length,
    due: live.filter((row) => row.due.getTime() <= limit).length,
    total: cardIds.size,
  };
}

/** One deck's progress. Served by the { deckId, userId, cardId } index. */
export async function getDeckProgress(
  userId: string,
  deck: Pick<LiveDeck, "id" | "cards">,
  now = new Date(),
): Promise<DeckProgress> {
  await connectDB();
  const rows = await FlashcardProgress.find({ deckId: deck.id, userId }, PROJECTION).lean<
    ProgressRow[]
  >();
  return summarize(rows, new Set(deck.cards.map((card) => card.id)), now);
}

export type DeckCardIds = { id: string; slug: string; cardIds: string[] };

/**
 * Progress for each started deck of a subject, by deck slug. One read, served
 * by the same index with a range per deck, so it grows with the subject's
 * cards, not with everything the student has studied.
 */
export async function getSubjectProgress(
  userId: string,
  decks: DeckCardIds[],
  now = new Date(),
): Promise<Record<string, DeckProgress>> {
  if (decks.length === 0) return {};
  await connectDB();
  const rows = await FlashcardProgress.find(
    { deckId: { $in: decks.map((deck) => deck.id) }, userId },
    PROJECTION,
  ).lean<ProgressRow[]>();
  const byDeck = Map.groupBy(rows, (row) => String(row.deckId));
  return Object.fromEntries(
    decks.flatMap((deck) => {
      const progress = summarize(byDeck.get(deck.id) ?? [], new Set(deck.cardIds), now);
      return progress.started ? [[deck.slug, progress]] : [];
    }),
  );
}

/** One student's started decks, most recently studied first. Only read the
 * published card IDs for those decks, never drafts or the card bodies. */
export async function getStudyProgress(userId: string, now = new Date()) {
  await connectDB();
  const rows = await FlashcardProgress.find({ userId }, { ...PROJECTION, lastReview: 1 })
    .lean<(ProgressRow & { lastReview: Date })[]>();
  if (!rows.length) return [];
  const byDeck = Map.groupBy(rows, (row) => String(row.deckId));
  const decks = await FlashcardDeck.find(
    { _id: { $in: Array.from(byDeck.keys()) }, live: { $ne: null } },
    { subject: 1, slug: 1, "live.title": 1, "live.cards.id": 1 },
  ).lean<{_id: unknown; subject: string; slug: string; live: {title: string; cards: {id: string}[]}}[]>();
  return decks.flatMap(({_id, slug, subject, live}) => {
    const ids = new Set(live.cards.map(c=>c.id));
    const current = byDeck.get(String(_id))!.filter(row=>ids.has(row.cardId));
    if (!current.length) return [];
    return [{
      ...summarize(current, ids, now),
      href: `/flashcards/${subject}/${slug}`,
      title: live.title,
      subject,
      unseen: ids.size - current.length,
      lastReview: current.reduce((latest, row) => Math.max(latest,row.lastReview.getTime()),0),
    }];
  }).sort((a,b)=>b.lastReview-a.lastReview);
}

export type StudyProgress = Awaited<ReturnType<typeof getStudyProgress>>[number];
