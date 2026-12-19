// The steps every import source shares: turning fields into cards, checking
// them, and splitting big decks. Client-safe.

import {
  cardInputSchema,
  MAX_CARDS_PER_DECK,
  MAX_DECK_BYTES,
  type CardInput,
} from "@/lib/validation/flashcards";
import { hasBlank } from "../cloze";
import { cardKey, isFlashcardImage, mapCardText } from "../text";
import { isPlaceholderImage } from "./images";

/** Keeps the check step responsive. */
export const MAX_IMPORT_CARDS = 10_000;

/** A card as read from a source, which may still be missing parts. */
export type ParsedCard = {
  card: CardInput;
  /** Something lost on the way in, such as an image. The card can still be used. */
  note?: string;
};

export type ParsedDeck = {
  title: string;
  description?: string;
  topic?: string;
  cards: ParsedCard[];
};

export type CheckedCard = {
  id: string;
  card: CardInput;
  /** Why the card is skipped unless someone ticks it. */
  issue: string | null;
  /** False when the server would refuse the card. */
  canImport: boolean;
};

/* --------------------------------- Fields --------------------------------- */

export const CARD_FIELDS = ["question", "answer", "hint", "explanation", "tags"] as const;
export type CardField = (typeof CARD_FIELDS)[number];
/** Which source column fills each card field. */
export type FieldMap = Record<CardField, number | null>;

const FIELD_NAMES: Record<CardField, string[]> = {
  question: ["question", "front", "term", "prompt", "text", "word", "q"],
  answer: ["answer", "back", "definition", "response", "meaning", "a"],
  hint: ["hint", "clue"],
  explanation: ["explanation", "back extra", "extra", "reason", "notes", "comments"],
  tags: ["tags", "tag", "labels"],
};

const normalizeName = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");

/** Whether a first row looks like column names rather than a card. */
export const looksLikeHeader = (row: readonly string[]) =>
  row.some((cell) =>
    Object.values(FIELD_NAMES).some((names) => names.includes(normalizeName(cell))),
  );

/** Matches columns by name, then falls back to the first two for question and answer. */
export function guessFields(names: readonly string[]): FieldMap {
  const normalized = names.map(normalizeName);
  const map: FieldMap = {
    question: null,
    answer: null,
    hint: null,
    explanation: null,
    tags: null,
  };
  const taken = new Set<number>();
  const claim = (field: CardField, index: number) => {
    if (index < 0 || taken.has(index)) return;
    map[field] = index;
    taken.add(index);
  };

  for (const field of CARD_FIELDS) {
    const known = FIELD_NAMES[field].find((name) => normalized.includes(name));
    if (known) claim(field, normalized.indexOf(known));
  }
  for (const field of ["question", "answer"] as const) {
    if (map[field] === null)
      claim(
        field,
        names.findIndex((_, index) => !taken.has(index)),
      );
  }
  return map;
}

/** Tags that fit the format. Anki writes nested ones as `Biology::Cells`. */
export function cleanTags(tags: readonly string[]): string[] {
  const cleaned = tags
    .map((tag) => (tag.split("::").pop() ?? "").replace(/_/g, " ").trim())
    .filter((tag) => tag && tag.length <= 40);
  return [...new Set(cleaned)].slice(0, 10);
}

/** AI and other tools often write LaTeX as \(…\); ours is $…$. */
export const normalizeMath = (text: string) =>
  text
    .replace(/(?<!\\)\\\(([\s\S]+?)\\\)/g, (_, math: string) => `$${math.trim()}$`)
    .replace(/(?<!\\)\\\[([\s\S]+?)\\\]/g, (_, math: string) => `$$${math.trim()}$$`);

/** A question with a blank in it becomes a fill-in-the-blank card. */
export function buildCard(
  fields: Partial<Record<Exclude<CardField, "tags">, string>>,
  tags: readonly string[] = [],
): CardInput {
  const clean = (value = "") => normalizeMath(value).trim();
  const question = clean(fields.question);
  const answer = clean(fields.answer);
  const hint = clean(fields.hint);
  const explanation = clean(fields.explanation);
  const shared = { tags: cleanTags(tags) };
  return hasBlank(question)
    ? {
        type: "cloze",
        ...shared,
        text: question,
        // These cards have no answer or hint field, so nothing is lost.
        explanation: [answer, hint, explanation].filter(Boolean).join("\n\n"),
      }
    : { type: "basic", ...shared, question, answer, hint, explanation };
}

export function cardFromRow(row: readonly string[], map: FieldMap): CardInput {
  const cell = (field: CardField) => (map[field] === null ? "" : (row[map[field]] ?? ""));
  return buildCard(
    {
      question: cell("question"),
      answer: cell("answer"),
      hint: cell("hint"),
      explanation: cell("explanation"),
    },
    cell("tags").split(/[,;]/),
  );
}

/* --------------------------------- Checking ------------------------------- */

const IMAGE = /!\[[^\]]*\]\(\s*([^)\s]*)[^)]*\)/g;

/** Removes images the server would refuse. */
function dropForeignImages(card: CardInput): {
  card: CardInput;
  dropped: boolean;
} {
  let dropped = false;
  const next = mapCardText(card, (text) =>
    text
      .replace(IMAGE, (whole, src: string) => {
        if (isFlashcardImage(src) || isPlaceholderImage(src)) return whole;
        dropped = true;
        return "";
      })
      .trim(),
  );
  return { card: next, dropped };
}

/** Finds problems and duplicates, counting cards the deck already has. */
export function checkCards(
  parsed: readonly ParsedCard[],
  idPrefix: string,
  existing: readonly CardInput[] = [],
): CheckedCard[] {
  const seen = new Map<string, string>();
  for (const card of existing) seen.set(cardKey(card), "Already in this deck");

  return parsed.map(({ card: raw, note }, index) => {
    const id = `${idPrefix}-${index}`;
    const { card, dropped } = dropForeignImages(raw);
    const result = cardInputSchema.safeParse(card);
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "This card can't be read";
      return { id, card, issue: note ?? message, canImport: false };
    }
    const key = cardKey(result.data);
    const duplicate = seen.get(key);
    if (!duplicate) seen.set(key, `Same question as card ${index + 1}`);
    const issue =
      duplicate ?? note ?? (dropped ? "An image from another website was left out" : null);
    return { id, card: result.data, issue, canImport: true };
  });
}

/* --------------------------------- Splitting ------------------------------ */

/** Room for the id the server adds to each card. */
const ID_BYTES = 48;
const encoder = new TextEncoder();
const cardBytes = (card: CardInput) => encoder.encode(JSON.stringify(card)).length + ID_BYTES;

export const deckBytes = (cards: readonly CardInput[]) =>
  cards.reduce((total, card) => total + cardBytes(card), 2);

/** Splits cards into decks within the card and size limits, keeping their order. */
export function splitDeck<T extends { card: CardInput }>(cards: readonly T[]): T[][] {
  const parts: T[][] = [];
  let bytes = Infinity;
  for (const item of cards) {
    const size = cardBytes(item.card);
    const current = parts.at(-1);
    if (!current || current.length >= MAX_CARDS_PER_DECK || bytes + size > MAX_DECK_BYTES) {
      parts.push([item]);
      bytes = 2 + size;
    } else {
      current.push(item);
      bytes += size;
    }
  }
  return parts;
}

const TITLE_MAX = 120;

export function partTitle(title: string, index: number, total: number): string {
  const suffix = total > 1 ? ` (part ${index + 1} of ${total})` : "";
  return (
    title
      .trim()
      .slice(0, TITLE_MAX - suffix.length)
      .trim() + suffix
  );
}
