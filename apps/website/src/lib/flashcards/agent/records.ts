// Which cards the agent wrote, in which run, and for which syllabus points.
// Nothing here is a stored status: a card's state comes from comparing its
// current content with what was recorded, so an edit by anyone counts at once.

import connectDB from "@/lib/mongodb";
import FlashcardCardRecord from "@/models/flashcardCardRecord";

const WRITES_KEPT = 20;

export type CardWrite = {
  hash: string;
  runId: string;
  outlineId: string;
  points: string[];
  at: Date;
};

export type CardRecord = {
  deckId: string;
  cardId: string;
  created: boolean;
  baseHash: string;
  writes: CardWrite[];
};

export async function getCardRecords(deckId: string): Promise<Map<string, CardRecord>> {
  await connectDB();
  const records = await FlashcardCardRecord.find({ deckId }, { _id: 0 }).lean<CardRecord[]>();
  return new Map(records.map((record) => [record.cardId, record]));
}

/**
 * Whether the card, as it is now, is one staff wrote. A staff card the agent
 * meant to edit still counts as theirs if the edit never reached the deck.
 */
export function isStaffCard(record: CardRecord | undefined, version: string): boolean {
  return !record || (!record.created && record.baseHash === version);
}

/** The write that produced this version. None means a person edited it since. */
export const writeBehind = (record: CardRecord, version: string): CardWrite | undefined =>
  record.writes.findLast((write) => write.hash === version);

/** Points the card covers, from the version it shows now or else the latest one. */
export function cardPoints(record: CardRecord | undefined, version: string): string[] {
  if (!record || isStaffCard(record, version)) return [];
  return (writeBehind(record, version) ?? record.writes.at(-1))?.points ?? [];
}

/**
 * Call before saving the deck. If the server stops in between, a new card's
 * record points at nothing and an edited card keeps its old state. The other
 * order could leave an unchecked AI card that looks like a staff card.
 *
 * `baseHash` is the version being replaced, or null for a new card.
 */
export async function recordWrites(
  deckId: string,
  { runId, outlineId }: { runId: string; outlineId: string },
  cards: { cardId: string; hash: string; points: string[]; baseHash: string | null }[],
): Promise<void> {
  const at = new Date();
  await Promise.all(
    cards.map(({ cardId, hash, points, baseHash }) =>
      FlashcardCardRecord.updateOne(
        { deckId, cardId },
        {
          $setOnInsert: { created: baseHash === null, baseHash: baseHash ?? "" },
          $push: {
            writes: { $each: [{ hash, points, runId, outlineId, at }], $slice: -WRITES_KEPT },
          },
        },
        { upsert: true },
      ),
    ),
  );
}

/** Tidies up after new cards the deck refused. */
export async function forgetNewCards(deckId: string, cardIds: string[]): Promise<void> {
  await FlashcardCardRecord.deleteMany({ deckId, cardId: { $in: cardIds } });
}
