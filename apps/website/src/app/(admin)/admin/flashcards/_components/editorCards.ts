// The editor's copy of a card. It keeps the fields of both card types, so
// switching type back and forth loses nothing.

import type { Card } from "@/lib/flashcards/types";
import type { CardInput } from "@/lib/validation/flashcards";

export type EditorCard = {
  id: string;
  type: "basic" | "cloze";
  question: string;
  answer: string;
  hint: string;
  text: string;
  explanation: string;
  /** Comma-separated, as typed. */
  tags: string;
};

export function emptyCard(type: EditorCard["type"] = "basic"): EditorCard {
  return {
    id: crypto.randomUUID(),
    type,
    question: "",
    answer: "",
    hint: "",
    text: "",
    explanation: "",
    tags: "",
  };
}

export function toEditorCard(card: Card): EditorCard {
  const base = { ...emptyCard(card.type), id: card.id, explanation: card.explanation };
  const tags = card.tags.join(", ");
  return card.type === "basic"
    ? { ...base, tags, question: card.question, answer: card.answer, hint: card.hint }
    : { ...base, tags, text: card.text };
}

export function toCard(card: EditorCard): Card {
  const shared = {
    id: card.id,
    explanation: card.explanation.trim(),
    tags: [
      ...new Set(
        card.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ],
  };
  return card.type === "basic"
    ? {
        ...shared,
        type: "basic",
        question: card.question.trim(),
        answer: card.answer.trim(),
        hint: card.hint.trim(),
      }
    : { ...shared, type: "cloze", text: card.text.trim() };
}

/** Untouched cards are dropped on save instead of raising an error. */
export function isBlankCard(card: CardInput): boolean {
  const main = card.type === "basic" ? card.question + card.answer + card.hint : card.text;
  return !main && !card.explanation;
}

export function switchType(card: EditorCard, type: EditorCard["type"]): EditorCard {
  if (type === card.type) return card;
  return {
    ...card,
    type,
    ...(type === "cloze" && !card.text ? { text: card.question } : {}),
    ...(type === "basic" && !card.question ? { question: card.text } : {}),
  };
}
