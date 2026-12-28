// What students see: published snapshots only, never the working copy. Cached
// under the `flashcards` tag, which the admin API refreshes.

import { cachedQuery } from "@/lib/data-cache";
import { getCachedResourceSubjects } from "@/lib/data/resources-homepage";
import connectDB from "@/lib/mongodb";
import FlashcardDeck from "@/models/flashcardDeck";
import type { ResourceSubjectSummary } from "@/types/resources2";
import { toCard } from "./cards";
import type { DeckCardIds } from "./stats";
import { FLASHCARDS_TAG, type Card, type DeckDetails, type LiveDeck, type LiveDeckSummary } from "./types";

// Five minutes, so a mistake taken out of a deck goes even if dropping the copy failed.
const CACHE = { revalidate: 300, tags: [FLASHCARDS_TAG] };
const LIVE = { live: { $ne: null } };

type LiveDoc = { _id: unknown; slug: string; live: DeckDetails & { cardCount: number; cards: Card[] } };

const toSummary = ({ slug, live }: LiveDoc): LiveDeckSummary => ({
  slug,
  title: live.title,
  description: live.description ?? "",
  board: live.board ?? "",
  level: live.level ?? "",
  topic: live.topic ?? "",
  cardCount: live.cardCount,
});

/* Uncached queries, exported for the database tests. */

export async function countLiveDecks(): Promise<Record<string, number>> {
  await connectDB();
  const rows = await FlashcardDeck.aggregate<{ _id: string; decks: number }>([
    { $match: LIVE },
    { $group: { _id: "$subject", decks: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.decks]));
}

export async function findLiveDecks(subject: string): Promise<LiveDeckSummary[]> {
  await connectDB();
  const docs = await FlashcardDeck.find(
    { subject, ...LIVE },
    {
      slug: 1,
      "live.title": 1,
      "live.description": 1,
      "live.board": 1,
      "live.level": 1,
      "live.topic": 1,
      "live.cardCount": 1,
    },
  ).lean<LiveDoc[]>();
  return docs
    .map(toSummary)
    .sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
}

export async function findLiveDeck(subject: string, slug: string): Promise<LiveDeck | null> {
  await connectDB();
  const doc = await FlashcardDeck.findOne(
    { subject, slug, ...LIVE },
    { slug: 1, live: 1 },
  ).lean<LiveDoc | null>();
  return doc && { ...toSummary(doc), id: String(doc._id), cards: doc.live.cards.map(toCard) };
}

/** Each live deck's id and card ids, for counting a student's progress. */
export async function findLiveCardIds(subject: string): Promise<DeckCardIds[]> {
  await connectDB();
  const docs = await FlashcardDeck.find(
    { subject, ...LIVE },
    { slug: 1, "live.cards.id": 1 },
  ).lean<{ _id: unknown; slug: string; live: { cards: { id: string }[] } }[]>();
  return docs.map((doc) => ({
    id: String(doc._id),
    slug: doc.slug,
    cardIds: doc.live.cards.map((card) => card.id),
  }));
}

/* ---------------------------------- Pages --------------------------------- */

export type FlashcardSubject = ResourceSubjectSummary & { decks: number };

const getDeckCounts = () => cachedQuery(["flashcards", "subjects"], countLiveDecks, CACHE);

/** Whether a subject page should link to flashcards. */
export async function hasFlashcards(subject: string): Promise<boolean> {
  try {
    return Boolean((await getDeckCounts())[subject]);
  } catch (error) {
    // The subject page matters more than this link.
    console.error("Counting flashcard decks failed:", error);
    return false;
  }
}

/** Subjects with at least one live deck, by name. */
export async function getFlashcardSubjects(): Promise<FlashcardSubject[]> {
  const [subjects, counts] = await Promise.all([
    getCachedResourceSubjects(),
    getDeckCounts(),
  ]);
  return subjects.flatMap((subject) => {
    const decks = counts[subject.slug];
    return decks ? [{ ...subject, decks }] : [];
  });
}

// Both check that the address exists before asking for more, so made-up
// addresses can't fill the cache.

/** Null when there is no such subject; `decks` can be empty. */
export async function getSubjectDecks(
  slug: string,
): Promise<{ subject: ResourceSubjectSummary; decks: LiveDeckSummary[] } | null> {
  const subject = (await getCachedResourceSubjects()).find((s) => s.slug === slug);
  if (!subject) return null;
  const decks = await cachedQuery(["flashcards", "decks", slug], () => findLiveDecks(slug), CACHE);
  return { subject, decks };
}

/** Call only for a subject getSubjectDecks has found. */
export const getSubjectCardIds = (slug: string) =>
  cachedQuery(["flashcards", "card-ids", slug], () => findLiveCardIds(slug), CACHE);

export async function getLiveDeck(
  subjectSlug: string,
  deckSlug: string,
): Promise<{ subject: ResourceSubjectSummary; deck: LiveDeck } | null> {
  const found = await getSubjectDecks(subjectSlug);
  if (!found?.decks.some((deck) => deck.slug === deckSlug)) return null;
  const deck = await cachedQuery(
    ["flashcards", "deck-v2", subjectSlug, deckSlug],
    () => findLiveDeck(subjectSlug, deckSlug),
    CACHE,
  );
  return deck && { subject: found.subject, deck };
}
