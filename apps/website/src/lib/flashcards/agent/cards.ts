// Writing cards for the agent. Every card is checked first, and one bad card
// refuses the whole call, so a deck never ends up with half a batch.

import {
  basicCardSchema,
  clozeCardSchema,
  deckInputSchema,
  type CardInput,
} from "@/lib/validation/flashcards";
import FlashcardDeck from "@/models/flashcardDeck";
import { randomUUID } from "crypto";
import { z } from "zod";
import { toCard } from "../cards";
import { FlashcardError } from "../errors";
import { normalizeMath } from "../import/cards";
import { canEdit } from "../rules";
import {
  addCards,
  assertCurrentCards,
  createDeck,
  getDeck,
  updateCards,
  type SaveResult,
} from "../service";
import { mapCardText } from "../text";
import type { AdminDeck, Card } from "../types";
import { cardVersion } from "../version";
import { DUET_ACTOR } from "./actor";
import { requireApprovedOutline } from "./outlines";
import { findDuplicates, renderProblems, type ExistingCard } from "./quality";
import { cardPoints, forgetNewCards, getCardRecords, isStaffCard, recordWrites } from "./records";

export const MAX_CARDS_PER_CALL = 10;

/* ---------------------------------- Input --------------------------------- */

const points = z
  .array(z.string().trim().min(1).max(40))
  .min(1, "Say which syllabus point the card covers")
  .max(3, "A card can cover 3 syllabus points at most. Split it into smaller cards.")
  .describe("Ids of the 1 to 3 outline points this card covers.");

/** Ids are ours to give, so they aren't part of the input. */
const basic = basicCardSchema.omit({ id: true }).extend({ points });
const cloze = clozeCardSchema.omit({ id: true }).extend({ points });
const edit = {
  cardId: z.string().min(1).max(64).describe("cardId from get_deck."),
  version: z.string().min(1).max(64).describe("The card's version from get_deck."),
};

export const newCardsInput = z
  .array(z.discriminatedUnion("type", [basic, cloze]))
  .min(1)
  .max(MAX_CARDS_PER_CALL);
export const cardEditsInput = z
  .array(z.discriminatedUnion("type", [basic.extend(edit), cloze.extend(edit)]))
  .min(1)
  .max(MAX_CARDS_PER_CALL);

export type NewCard = z.infer<typeof newCardsInput>[number];
export type EditedCard = z.infer<typeof cardEditsInput>[number];

/* --------------------------------- Checks --------------------------------- */

/**
 * Cards a new one mustn't repeat: working and live ones in the subject, from
 * decks with the same board or none. A deck with no board is for every board.
 */
export async function cardsToCompare(
  deck: Pick<AdminDeck, "id" | "subject" | "board">,
  replacedIds: ReadonlySet<string> = new Set(),
): Promise<(ExistingCard & { card: Card; deckTopic: string })[]> {
  const fits = (board: string | undefined) => !deck.board || !board || board === deck.board;
  const docs = await FlashcardDeck.find(
    { subject: deck.subject },
    { title: 1, topic: 1, board: 1, cards: 1, "live.board": 1, "live.cards": 1 },
  ).lean<
    {
      _id: unknown;
      title: string;
      topic?: string;
      board?: string;
      cards: Card[];
      live?: { board?: string; cards: Card[] } | null;
    }[]
  >();

  return docs.flatMap((doc) => {
    const deckId = String(doc._id);
    const seen = new Set<string>();
    return [...(fits(doc.board) ? doc.cards : []), ...(doc.live && fits(doc.live.board) ? doc.live.cards : [])]
      .map(toCard)
      .filter((card) => {
        if (deckId === deck.id && replacedIds.has(card.id)) return false;
        const key = `${card.id} ${cardVersion(card)}`;
        return seen.size !== seen.add(key).size;
      })
      .map((card) => ({ card, deckId, deckTitle: doc.title, deckTopic: doc.topic ?? "" }));
  });
}

const agentCanEdit = (deck: AdminDeck) =>
  canEdit(
    {
      status: deck.status,
      isLive: deck.isLive,
      everLive: deck.everLive,
      cardCount: deck.cardCount,
      submittedByUserId: deck.submittedBy?.userId ?? null,
    },
    DUET_ACTOR,
  );

type Syllabus = { subject: string; board: string; level: string };
const fitsSyllabus = (deck: AdminDeck, syllabus: Syllabus) =>
  deck.subject === syllabus.subject &&
  (!deck.board || deck.board === syllabus.board) &&
  (!deck.level || deck.level === syllabus.level);

/** Whether cards for this syllabus can go in the deck now. */
export const takesCards = (deck: AdminDeck, syllabus: Syllabus) =>
  agentCanEdit(deck) && fitsSyllabus(deck, syllabus);

async function loadForWriting(deckId: string, outlineId: string) {
  const outline = await requireApprovedOutline(outlineId);
  const deck = await getDeck(deckId);
  if (!agentCanEdit(deck)) {
    throw new FlashcardError(403, "This deck is in review, so it can't be edited right now.");
  }
  if (!fitsSyllabus(deck, outline)) {
    throw new FlashcardError(
      400,
      `This deck is for ${[deck.subject, deck.board, deck.level].filter(Boolean).join(" ")}, but the outline is for ${outline.subject} ${outline.board} ${outline.level}. Use an outline that matches.`,
    );
  }
  const pointIds = new Set(outline.topics.flatMap((topic) => topic.points.map((point) => point.id)));
  return { deck, pointIds };
}

/** Refuses the call if any card has a problem. Returns close matches as warnings. */
export async function checkCards(
  cards: { card: CardInput; points: string[] }[],
  pointIds: ReadonlySet<string>,
  existing: ExistingCard[],
  pointsFrom = "the outline",
): Promise<string[]> {
  const duplicates = findDuplicates(
    cards.map(({ card }) => card),
    existing,
  );
  const problems = cards.flatMap(({ card, points }, index) => {
    const found = renderProblems(card);
    const unknown = points.filter((point) => !pointIds.has(point));
    if (unknown.length) found.push(`points: ${unknown.join(", ")} isn't in ${pointsFrom}.`);
    const { same } = duplicates[index];
    if (same) found.push(`it asks the same thing as ${same}. Leave it out or ask something else.`);
    return found.map((problem) => `- Card ${index + 1}, ${problem}`);
  });
  if (problems.length) {
    throw new FlashcardError(
      400,
      `Nothing was saved. Fix these, then send the whole batch again:\n${problems.join("\n")}`,
    );
  }
  return duplicates.flatMap(({ close }, index) =>
    close.map((label) => `Card ${index + 1} is close to ${label}. Keep it only if it tests something else.`),
  );
}

/** Splits what the tool was sent into the card itself and what we note about it. */
export function readCard({ points, ...card }: NewCard): { card: CardInput; points: string[] } {
  return {
    card: mapCardText<CardInput>(card, (text) => normalizeMath(text).trim()),
    points: [...new Set(points)],
  };
}

const versionOf = (card: CardInput) => cardVersion({ ...card, id: "" });

const saved = (deckId: string, result: SaveResult, versions: string[], warnings: string[]) => ({
  deckId,
  cards: result.cardIds.map((cardId, index) => ({
    number: index + 1,
    cardId,
    version: versions[index],
  })),
  warnings: [...result.warnings, ...warnings],
});

/* ---------------------------------- Tools --------------------------------- */

export async function createDeckForAgent(input: {
  outlineId: string;
  topicId: string;
  title: string;
  description: string;
}) {
  const outline = await requireApprovedOutline(input.outlineId);
  const topic = outline.topics.find(({ id }) => id === input.topicId);
  if (!topic) {
    throw new FlashcardError(400, `This outline has no topic with the id ${input.topicId}.`);
  }

  // A repeated call would leave an empty deck that the agent can't delete.
  const { subject, board, level } = outline;
  const twin = await FlashcardDeck.findOne({ subject, board, level, title: input.title }, { _id: 1 })
    .collation({ locale: "en", strength: 2 })
    .lean<{ _id: unknown } | null>();
  if (twin) {
    throw new FlashcardError(
      409,
      `There's already a deck with this title for ${board} ${level}: ${String(twin._id)}. Add cards to it, or pick another title.`,
    );
  }

  const { id } = await createDeck(
    deckInputSchema.parse({
      subject,
      board,
      level,
      topic: topic.title,
      title: input.title,
      description: input.description,
      source: "ai",
    }),
    DUET_ACTOR,
  );
  return { deckId: id, topic: topic.title, status: "draft" };
}

export async function addCardsForAgent(input: {
  runId: string;
  deckId: string;
  outlineId: string;
  cards: NewCard[];
}) {
  const { deck, pointIds } = await loadForWriting(input.deckId, input.outlineId);
  const cards = input.cards.map(readCard);
  const warnings = await checkCards(cards, pointIds, await cardsToCompare(deck));
  return saveNewCards(deck.id, input, cards, warnings);
}

/** Saves cards that have been checked. */
export async function saveNewCards(
  deckId: string,
  write: { runId: string; outlineId: string },
  cards: { card: CardInput; points: string[] }[],
  warnings: string[],
) {
  const ids = cards.map(() => randomUUID() as string);
  const versions = cards.map(({ card }) => versionOf(card));
  await recordWrites(
    deckId,
    write,
    cards.map(({ points }, i) => ({ cardId: ids[i], hash: versions[i], points, baseHash: null })),
  );
  try {
    const result = await addCards(
      deckId,
      { cards: cards.map(({ card }) => card), source: "ai" },
      DUET_ACTOR,
      ids,
    );
    return saved(deckId, result, versions, warnings);
  } catch (error) {
    // Only when we know nothing was saved. After a lost connection it may have been.
    if (error instanceof FlashcardError) await forgetNewCards(deckId, ids);
    throw error;
  }
}

export async function updateCardsForAgent(input: {
  runId: string;
  deckId: string;
  outlineId: string;
  cards: EditedCard[];
}) {
  const { deck, pointIds } = await loadForWriting(input.deckId, input.outlineId);
  assertCurrentCards(deck.cards, input.cards);

  const edits = input.cards.map(({ cardId, version, ...card }) => ({
    cardId,
    version,
    ...readCard(card as NewCard),
  }));
  const versions = edits.map(({ card }) => versionOf(card));
  const records = await getCardRecords(deck.id);
  const samePoints = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();
  const same = edits.findIndex(
    ({ cardId, version, points }, i) =>
      version === versions[i] &&
      // Points are only kept for cards the agent wrote.
      (isStaffCard(records.get(cardId), version) ||
        samePoints(points, cardPoints(records.get(cardId), version))),
  );
  if (same >= 0) {
    throw new FlashcardError(400, `Card ${same + 1} is the same as it is now. Leave it out.`);
  }
  const replaced = new Set(edits.map(({ cardId }) => cardId));
  const warnings = await checkCards(edits, pointIds, await cardsToCompare(deck, replaced));

  await recordWrites(
    deck.id,
    input,
    edits.map(({ cardId, version, points }, i) => ({
      cardId,
      hash: versions[i],
      points,
      baseHash: version,
    })),
  );
  const result = await updateCards(deck.id, edits, DUET_ACTOR);
  return saved(deck.id, result, versions, warnings);
}
