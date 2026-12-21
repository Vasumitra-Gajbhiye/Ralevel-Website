// Grouping and filtering for the subject page. Client-safe.

import type { LiveDeckSummary } from "./types";

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** "CAIE · AS · 24 cards" */
export const deckMeta = (deck: LiveDeckSummary) =>
  [deck.board, deck.level, plural(deck.cardCount, "card")].filter(Boolean).join(" · ");

/** Boards to filter by; empty when there is nothing to choose between. */
export function boardChoices(decks: LiveDeckSummary[]): string[] {
  const boards = [...new Set(decks.map((deck) => deck.board).filter(Boolean))].sort();
  return boards.length > 1 ? boards : [];
}

/** A deck without a board suits every board. */
export const forBoard = (decks: LiveDeckSummary[], board: string) =>
  board ? decks.filter((deck) => !deck.board || deck.board === board) : decks;

/** Topics in order, ignoring capitals. Decks without a topic come last. */
export function groupByTopic(
  decks: LiveDeckSummary[],
): { topic: string; decks: LiveDeckSummary[] }[] {
  const groups = new Map<string, { topic: string; decks: LiveDeckSummary[] }>();
  for (const deck of decks) {
    const key = deck.topic.toLowerCase();
    const group = groups.get(key);
    if (group) group.decks.push(deck);
    else groups.set(key, { topic: deck.topic, decks: [deck] });
  }
  return [...groups.values()].sort((a, b) =>
    !a.topic || !b.topic
      ? Number(!a.topic) - Number(!b.topic)
      : a.topic.localeCompare(b.topic, "en", { numeric: true, sensitivity: "base" }),
  );
}

/** "12 of 20 learned · 5 due", leaving out due when nothing is. */
export function progressLine({ learned, total, due }: { learned: number; total: number; due: number }) {
  const parts = [`${learned} of ${total} learned`];
  if (due > 0) parts.push(`${due} due`);
  return parts.join(" · ");
}
