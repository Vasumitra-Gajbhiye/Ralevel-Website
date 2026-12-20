// What the agent sees of decks. Staff names stay out: it doesn't need them.

import { FlashcardError } from "../errors";
import { canEdit } from "../rules";
import { getDeck, listDecks, listSubjects, type DeckFilters } from "../service";
import type { AdminDeckRow } from "../types";
import { DUET_ACTOR } from "./actor";
import { cardVersion } from "./records";
import { markDeckSeen } from "./runs";

const DECKS_PER_PAGE = 50;
/** A full deck is up to 1 MB, more than Claude accepts in one result. */
const CARDS_PER_PAGE = 100;

const summary = (deck: AdminDeckRow) => ({
  deckId: deck.id,
  subject: deck.subject,
  title: deck.title,
  description: deck.description,
  board: deck.board,
  level: deck.level,
  topic: deck.topic,
  cardCount: deck.cardCount,
  status: deck.status,
  isLive: deck.isLive,
  updatedAt: deck.updatedAt,
});

export async function listDecksForAgent({
  page = 1,
  ...filters
}: DeckFilters & { page?: number }) {
  // An empty list for a misspelt subject would read as "no decks yet".
  if (filters.subject && !(await listSubjects()).some(({ slug }) => slug === filters.subject)) {
    throw new FlashcardError(
      400,
      `There's no subject "${filters.subject}". Use a slug from list_subjects.`,
    );
  }
  const { data, pagination } = await listDecks({ ...filters, page, limit: DECKS_PER_PAGE });
  return {
    decks: data.map(summary),
    page,
    totalPages: pagination.totalPages,
    totalDecks: pagination.total,
  };
}

export async function getDeckForAgent(runId: string, deckId: string, page = 1) {
  const deck = await getDeck(deckId);
  const totalPages = Math.max(1, Math.ceil(deck.cards.length / CARDS_PER_PAGE));
  if (page > totalPages) {
    throw new FlashcardError(400, `This deck has ${totalPages} pages of cards at most.`);
  }
  await markDeckSeen(runId, deck.id);

  const start = (page - 1) * CARDS_PER_PAGE;
  return {
    ...summary(deck),
    revision: deck.revision,
    canEdit: canEdit(
      {
        status: deck.status,
        isLive: deck.isLive,
        everLive: deck.everLive,
        cardCount: deck.cardCount,
        submittedByUserId: deck.submittedBy?.userId ?? null,
      },
      DUET_ACTOR,
    ),
    reviewNote: deck.reviewNote,
    page,
    totalPages,
    cards: deck.cards.slice(start, start + CARDS_PER_PAGE).map(({ id, ...card }, index) => ({
      number: start + index + 1,
      cardId: id,
      version: cardVersion({ id, ...card }),
      ...card,
    })),
  };
}
