// How far along a plan's topic is. Always counted from the deck as it is now,
// so a run that was cut off, or a person's edit, can't leave it wrong.

import { MAX_CARDS_PER_DECK } from "@/lib/validation/flashcards";
import FlashcardDeck from "@/models/flashcardDeck";
import { FlashcardError } from "../errors";
import { getDeck } from "../service";
import type { AdminDeck } from "../types";
import { cardVersion } from "../version";
import { takesCards } from "./cards";
import type { OutlineTopic } from "./outlines";
import type { PlanDoc } from "./plans";
import { cardPoints, getCardRecords, type CardRecord } from "./records";

export type Settled = {
  covered: { pointId: string; cardId: string }[];
  skipped: { pointId: string; reason: string }[];
};

export type TopicProgress = {
  deck: AdminDeck | null;
  /** Cards on the deck for each point. */
  counts: Map<string, number>;
  /** Points with no card that aren't covered or skipped. */
  missing: string[];
  /** Points whose only cards were taken out, and why. They get no more. */
  dropped: Map<string, string>;
  /** Cards still to write. None means the topic is finished. */
  cardsLeft: number;
  /** In review, or staff moved the deck to another syllabus. */
  blocked: boolean;
};

/** The deck made for a plan's topic. The link is on the deck, so nothing can lose it. */
export async function findTopicDeck(planId: string, topicId: string): Promise<AdminDeck | null> {
  const found = await FlashcardDeck.findOne(
    { "duet.planId": planId, "duet.topicId": topicId },
    { _id: 1 },
  ).lean<{ _id: unknown } | null>();
  if (!found) return null;
  try {
    return await getDeck(String(found._id));
  } catch (error) {
    // Deleted in between.
    if (error instanceof FlashcardError && error.status === 404) return null;
    throw error;
  }
}

/** Cards the agent made that were taken out, with the points they were for. */
export const droppedPoints = (
  cards: readonly { id: string }[],
  records: ReadonlyMap<string, CardRecord>,
): { points: string[]; reason: string }[] => {
  const present = new Set(cards.map(({ id }) => id));
  return [...records.values()]
    .filter(({ created, dropped, cardId }) => created && dropped && !present.has(cardId))
    .map(({ writes, dropped }) => ({ points: writes.at(-1)?.points ?? [], reason: dropped! }));
};

/**
 * The target is the plan's average over the points that are still wanted.
 * Covered and skipped points need nothing more, so a topic can always be
 * finished, even when there's nothing left worth asking.
 */
export async function topicProgress(
  plan: PlanDoc,
  topic: OutlineTopic,
  { covered, skipped }: Settled,
): Promise<TopicProgress> {
  const deck = await findTopicDeck(String(plan._id), topic.id);
  const records = deck ? await getCardRecords(deck.id) : new Map<string, CardRecord>();
  const settled = new Set([...covered, ...skipped].map(({ pointId }) => pointId));
  const counts = new Map(topic.points.map(({ id }) => [id, 0]));

  const written: string[][] = [];
  for (const card of deck?.cards ?? []) {
    const points = cardPoints(records.get(card.id), cardVersion(card)).filter((id) => counts.has(id));
    for (const id of points) counts.set(id, counts.get(id)! + 1);
    written.push(points);
  }

  // A card that was taken out still counts as written, or the agent could write
  // and fail the same one for ever.
  const reasons = droppedPoints(deck?.cards ?? [], records);
  const dropped = new Map<string, string>();
  for (const { points, reason } of reasons) {
    written.push(points);
    for (const id of points) if (counts.get(id) === 0) dropped.set(id, reason);
  }
  for (const id of dropped.keys()) settled.add(id);
  const counted = written.filter((points) => points.some((id) => !settled.has(id))).length;

  const open = topic.points.filter(({ id }) => !settled.has(id));
  const missing = open.filter(({ id }) => counts.get(id) === 0).map(({ id }) => id);
  const wanted = Math.max(open.length * plan.cardsPerPoint - counted, missing.length);
  return {
    deck,
    counts,
    missing,
    dropped,
    cardsLeft: Math.max(0, Math.min(wanted, MAX_CARDS_PER_DECK - (deck?.cardCount ?? 0))),
    blocked: deck !== null && !takesCards(deck, plan),
  };
}
