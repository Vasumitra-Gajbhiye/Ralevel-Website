// Which cards the agent wrote, in which run, and for which syllabus points.
// Nothing here is a stored status: a card's state comes from comparing its
// current content with what was recorded, so an edit by anyone counts at once.

import connectDB from "@/lib/mongodb";
import FlashcardCardRecord from "@/models/flashcardCardRecord";

const WRITES_KEPT = 20;
/** Checks a card may fail in a row: the first, then one after each of two fixes. */
export const MAX_FAILURES = 3;

export type CardWrite = {
  hash: string;
  runId: string;
  outlineId: string;
  points: string[];
  at: Date;
};

export type Verdict = { check: string; passed: boolean; note: string };

export type CardRecord = {
  deckId: string;
  cardId: string;
  created: boolean;
  baseHash: string;
  writes: CardWrite[];
  claim?: { runId: string; hash: string; until: Date };
  answer?: { runId: string; hash: string; text: string; at: Date };
  check?: { runId: string; hash: string; passed: boolean; verdicts: Verdict[]; at: Date };
  readers?: string[];
  failures?: number;
  dropped?: string;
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

/**
 * - `staff`: a person wrote it, so it needs no check
 * - `live`: the same as what students see, so a person has approved it
 * - `unchecked`: never checked, or changed since
 */
export type CardState = "staff" | "live" | "passed" | "failed" | "unchecked";

export function cardState(
  record: CardRecord | undefined,
  version: string,
  liveVersion?: string,
): CardState {
  if (!record || isStaffCard(record, version)) return "staff";
  const check = record.check?.hash === version ? record.check : undefined;
  if (check?.passed) return "passed";
  if (version === liveVersion) return "live";
  return check ? "failed" : "unchecked";
}

/** Why the last check failed, in the checker's words. */
export const failureNote = (record: CardRecord | undefined): string =>
  (record?.check?.verdicts ?? [])
    .filter(({ passed }) => !passed)
    .map(({ check, note }) => {
      const name = check.replace("_", " ");
      return `${name[0].toUpperCase()}${name.slice(1)}: ${note}`;
    })
    .join(" ");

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
          // The same text for another syllabus point: its old check was for the
          // old point. Any other edit changes the version, which does this.
          ...(baseHash === hash ? { $unset: { check: "" } } : {}),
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
