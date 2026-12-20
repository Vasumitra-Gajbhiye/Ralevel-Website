import type { CardInput, DeckSource } from "@/lib/validation/flashcards";

/** Cache tag for everything students see. */
export const FLASHCARDS_TAG = "flashcards";

export const DECK_STATUSES = ["draft", "in_review", "changes_requested", "published"] as const;
export type DeckStatus = (typeof DECK_STATUSES)[number];

/** A saved card: the input format plus a permanent id. */
export type Card = CardInput & { id: string };

export type DeckPerson = { userId: string; name: string };

export type DeckDetails = {
  title: string;
  description: string;
  board: string;
  level: string;
  topic: string;
};

export const DECK_EVENTS = [
  "created",
  "cards_added",
  "cards_edited",
  "cards_removed",
  "submitted",
  "withdrawn",
  "changes_requested",
  "published",
  "unpublished",
  "discarded",
] as const;

export type DeckEvent = {
  type: (typeof DECK_EVENTS)[number];
  by: DeckPerson;
  via: "web" | "mcp";
  note: string;
  at: string;
};

export type AdminDeckRow = DeckDetails & {
  id: string;
  subject: string;
  subjectName: string;
  slug: string;
  cardCount: number;
  source: DeckSource;
  status: DeckStatus;
  isLive: boolean;
  updatedAt: string;
  updatedBy: string;
};

export type AdminDeck = AdminDeckRow & {
  revision: number;
  cards: Card[];
  /** What students see now, for marking changes. Null when not live. */
  live: (DeckDetails & { cards: Card[]; publishedAt: string }) | null;
  everLive: boolean;
  reviewNote: string;
  submittedBy: DeckPerson | null;
  history: DeckEvent[];
};

/** A published deck as students see it in lists. */
export type LiveDeckSummary = DeckDetails & { slug: string; cardCount: number };
export type LiveDeck = LiveDeckSummary & { id: string; cards: Card[] };

/** A card in a study session, which can mix decks. */
export type StudyCard = Card & { deckId: string };
