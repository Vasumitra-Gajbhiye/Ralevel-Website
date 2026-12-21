// How much of a syllabus a student has learned. A point is learned when every
// live card tagged with it is learned. Tags come from what Duet wrote
// (flashcardCardRecord), and count only while the live card is still exactly
// what Duet wrote, so a staff edit drops them.

import { cachedQuery } from "@/lib/data-cache";
import connectDB from "@/lib/mongodb";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardOutline from "@/models/flashcardOutline";
import FlashcardProgress from "@/models/flashcardProgress";
import { writeBehind, type CardRecord } from "./agent/records";
import { toCard } from "./cards";
import type { Rating } from "./session";
import { isLearned } from "./stats";
import { FLASHCARDS_TAG, type Card } from "./types";
import { cardVersion } from "./version";

const CACHE = { revalidate: 3600, tags: [FLASHCARDS_TAG] };

/** `deckId:cardId` */
export type CardKey = string;
const cardKey = (deckId: string, cardId: string): CardKey => `${deckId}:${cardId}`;

/** One approved outline and the live cards tagged with each of its points. */
export type OutlinePointCards = {
  outlineId: string;
  /** Such as "CAIE 9702 AS". */
  label: string;
  /** The outline's submitted revision and exam years, so a course edition can pin them. */
  revision: number;
  years: string;
  /** Every point in the outline, with cards or not. */
  totalPoints: number;
  /** Points that have at least one live card. A plain object, so it caches. */
  points: Record<string, CardKey[]>;
};

type OutlineRow = {
  _id: unknown;
  board: string;
  level: string;
  code: string;
  revision?: number;
  years?: string;
  topics: { points: { id: string }[] }[];
};
type DeckRow = { _id: unknown; live: { cards: Card[] } };

/** Uncached, exported for the database tests. Approved outlines only, by label. */
export async function findSubjectPointCards(subject: string): Promise<OutlinePointCards[]> {
  await connectDB();
  const outlines = await FlashcardOutline.find(
    { subject, status: "approved" },
    { board: 1, level: 1, code: 1, revision: 1, years: 1, "topics.points.id": 1 },
  ).lean<OutlineRow[]>();
  if (outlines.length === 0) return [];

  const decks = await FlashcardDeck.find(
    { subject, live: { $ne: null } },
    { "live.cards": 1 },
  ).lean<DeckRow[]>();
  const records = decks.length
    ? await FlashcardCardRecord.find(
        { deckId: { $in: decks.map((deck) => String(deck._id)) } },
        { _id: 0, deckId: 1, cardId: 1, created: 1, baseHash: 1, writes: 1 },
      ).lean<CardRecord[]>()
    : [];
  const byKey = new Map(records.map((record) => [cardKey(record.deckId, record.cardId), record]));

  const result = outlines.map((outline) => ({
    outlineId: String(outline._id),
    label: `${outline.board} ${outline.code} ${outline.level}`,
    revision: outline.revision ?? 0,
    years: outline.years ?? "",
    ids: new Set(outline.topics.flatMap((topic) => topic.points.map((point) => point.id))),
    points: {} as Record<string, CardKey[]>,
  }));
  const byId = new Map(result.map((entry) => [entry.outlineId, entry]));

  for (const deck of decks) {
    for (const card of deck.live.cards) {
      const key = cardKey(String(deck._id), card.id);
      const record = byKey.get(key);
      // Only the exact version Duet wrote keeps its tags.
      const write = record && writeBehind(record, cardVersion(toCard(card)));
      const outline = write && byId.get(write.outlineId);
      if (!outline) continue;
      for (const id of write.points) {
        if (outline.ids.has(id)) (outline.points[id] ??= []).push(key);
      }
    }
  }

  return result
    .map(({ ids, ...entry }) => ({ ...entry, totalPoints: ids.size }))
    .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
}

/** Call only for a subject that has a page, so made-up slugs can't fill the cache. */
export const getSubjectPointCards = (subject: string) =>
  cachedQuery(["flashcards", "point-cards", subject], () => findSubjectPointCards(subject), CACHE);

/* --------------------------------- Student -------------------------------- */

export type CoverageLine = {
  outlineId: string;
  label: string;
  learnedPoints: number;
  totalPoints: number;
};

type CoverageRow = { deckId: unknown; cardId: string; interval: number; lastRating?: Rating | null };

/**
 * Pure. Null when the student hasn't studied any card tagged for the outline.
 * `studied` and `learned` hold card keys.
 */
export function outlineCoverage(
  outline: OutlinePointCards,
  studied: ReadonlySet<CardKey>,
  learned: ReadonlySet<CardKey>,
): CoverageLine | null {
  const lists = Object.values(outline.points);
  if (!lists.some((keys) => keys.some((key) => studied.has(key)))) return null;
  return {
    outlineId: outline.outlineId,
    label: outline.label,
    learnedPoints: lists.filter((keys) => keys.length > 0 && keys.every((key) => learned.has(key)))
      .length,
    totalPoints: outline.totalPoints,
  };
}

/**
 * Coverage lines by subject slug, for subjects with at least one touched
 * outline. One progress read over the tagged decks, on the
 * { deckId, userId, cardId } index. Pass subjects that have pages.
 */
export async function getCoverage(
  userId: string,
  subjects: readonly string[],
  load: (subject: string) => Promise<OutlinePointCards[]> = getSubjectPointCards,
): Promise<Record<string, CoverageLine[]>> {
  const outlines = await Promise.all(subjects.map(async (slug) => [slug, await load(slug)] as const));
  const deckIds = new Set(
    outlines.flatMap(([, list]) =>
      list.flatMap((outline) => Object.values(outline.points).flat().map((key) => key.split(":")[0])),
    ),
  );
  if (deckIds.size === 0) return {};

  await connectDB();
  const rows = await FlashcardProgress.find(
    { deckId: { $in: [...deckIds] }, userId },
    { _id: 0, deckId: 1, cardId: 1, interval: 1, lastRating: 1 },
  ).lean<CoverageRow[]>();
  const studied = new Set(rows.map((row) => cardKey(String(row.deckId), row.cardId)));
  const learned = new Set(
    rows.filter(isLearned).map((row) => cardKey(String(row.deckId), row.cardId)),
  );

  return Object.fromEntries(
    outlines.flatMap(([slug, list]) => {
      const lines = list.flatMap((outline) => outlineCoverage(outline, studied, learned) ?? []);
      return lines.length ? [[slug, lines]] : [];
    }),
  );
}
