// What reviewers see about the agent's cards. Loaded apart from the deck, for
// admin pages only, so none of it can end up on a card that students get.

import connectDB from "@/lib/mongodb";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import FlashcardPlan from "@/models/flashcardPlan";
import FlashcardTask from "@/models/flashcardTask";
import { findOutline, findOutlineFor, type OutlineDoc } from "./outlines";
import { writeKey, type PlanDoc } from "./plans";
import { failureNote, getCardRecords, writeBehind, type CardState } from "./records";
import { trackDeck } from "./submit";
import { droppedPoints, type Settled } from "./topics";

type Point = { id: string; text: string };

export type DeckChecks = {
  /** By card id. Cards staff wrote aren't here. */
  cards: Record<string, { state: Exclude<CardState, "staff">; note: string; points: Point[] }>;
  /** Syllabus points with no card, and why. */
  skipped: (Point & { reason: string })[];
  /** What the agent told the reviewer when it last submitted the deck. */
  message: string;
};

/** Null for a deck the agent had no part in. */
export async function getDeckChecks(deckId: string): Promise<DeckChecks | null> {
  const [tracked, records] = await Promise.all([trackDeck(deckId), getCardRecords(deckId)]);
  if (!tracked || (records.size === 0 && !tracked.duet.planId)) return null;
  const { deck, duet } = tracked;

  const outlines = new Map<string, OutlineDoc | null>();
  for (const id of new Set([...records.values()].map(({ writes }) => writes.at(-1)!.outlineId))) {
    outlines.set(id, await findOutline(id).catch(() => null));
  }
  const textOf = (outline: OutlineDoc | null | undefined, id: string): Point => ({
    id,
    text:
      outline?.topics.flatMap(({ points }) => points).find((point) => point.id === id)?.text ?? "",
  });

  const cards: DeckChecks["cards"] = {};
  for (const { card, version, record, state } of tracked.cards) {
    if (state === "staff" || !record) continue;
    const { outlineId, points } = writeBehind(record, version) ?? record.writes.at(-1)!;
    cards[card.id] = {
      state,
      note: state === "failed" ? failureNote(record) : "",
      points: points.map((id) => textOf(outlines.get(outlineId), id)),
    };
  }

  const skipped = new Map<string, string>();
  let outline = [...outlines.values()][0];
  if (duet.planId) {
    const [plan, task] = await Promise.all([
      FlashcardPlan.findById(duet.planId).lean<PlanDoc | null>(),
      FlashcardTask.findOne({ key: writeKey(duet.planId, duet.topicId ?? "") }).lean<Settled | null>(),
    ]);
    if (plan) outline = await findOutlineFor(plan);
    for (const { pointId, reason } of task?.skipped ?? []) skipped.set(pointId, reason);
  }
  const withCards = new Set(Object.values(cards).flatMap(({ points }) => points.map(({ id }) => id)));
  for (const { points, reason } of droppedPoints(deck.cards, records)) {
    for (const id of points) if (!withCards.has(id)) skipped.set(id, reason);
  }

  const sent = deck.history.findLast(({ type }) => type === "submitted");
  return {
    cards,
    skipped: [...skipped].map(([id, reason]) => ({ ...textOf(outline, id), reason })),
    message: sent?.via === "mcp" ? sent.note : "",
  };
}

/** Which of these decks have cards the agent wrote or edited. */
export async function decksWithAgentCards(deckIds: string[]): Promise<string[]> {
  await connectDB();
  return FlashcardCardRecord.distinct("deckId", { deckId: { $in: deckIds } });
}
