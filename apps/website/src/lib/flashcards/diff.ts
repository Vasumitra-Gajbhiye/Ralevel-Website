// Marks what changed between the live deck and the working copy. Cards are
// matched by id, so reordering isn't a change to a card. Client-safe.

import type { Card } from "./types";

export type CardChange = "new" | "edited" | null;

/** The parts of a card that matter, in a fixed order. */
export function cardFingerprint(card: Card): string {
  const tags = [...card.tags].sort();
  return JSON.stringify(
    card.type === "basic"
      ? [card.type, card.question, card.answer, card.hint, card.explanation, tags]
      : [card.type, card.text, card.explanation, tags],
  );
}

export function diffCards(live: readonly Card[], working: readonly Card[]) {
  const before = new Map(live.map((card) => [card.id, cardFingerprint(card)]));
  const changes = new Map<string, CardChange>();
  for (const card of working) {
    const old = before.get(card.id);
    changes.set(card.id, old === undefined ? "new" : old === cardFingerprint(card) ? null : "edited");
  }
  const kept = new Set(working.map((card) => card.id));
  return { changes, removed: live.filter((card) => !kept.has(card.id)) };
}
