import type { Card } from "./types";

/** A stored card as a plain object, with every optional field filled in. */
export function toCard(card: Card): Card {
  const shared = { id: card.id, explanation: card.explanation ?? "", tags: [...(card.tags ?? [])] };
  return card.type === "basic"
    ? { ...shared, type: "basic", question: card.question, answer: card.answer, hint: card.hint ?? "" }
    : { ...shared, type: "cloze", text: card.text };
}
