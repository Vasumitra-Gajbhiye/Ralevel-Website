// Helpers for card text. Client-safe.

import type { CardInput } from "@/lib/validation/flashcards";
import { parseCloze } from "./cloze";

export const FLASHCARD_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_FLASHCARD_IMAGE_BYTES = 5 * 1024 * 1024;

const IMAGE = /!\[([^\]]*)\]\(\s*([^)\s]*)[^)]*\)/g;
const IMAGE_PATH = /^\/flashcard_images\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp|gif)$/;

/** Only images we uploaded are ever shown. */
export function isFlashcardImage(path: string | undefined): path is string {
  return typeof path === "string" && IMAGE_PATH.test(path);
}

/** Removes images hosted anywhere else; returns how many were dropped. */
export function stripForeignImages(text: string): { text: string; removed: number } {
  let removed = 0;
  const cleaned = text.replace(IMAGE, (whole, _alt: string, src: string) => {
    if (isFlashcardImage(src)) return whole;
    removed++;
    return "";
  });
  return { text: removed ? cleaned.trim() : text, removed };
}

type TextField = "question" | "answer" | "hint" | "text" | "explanation";
const TEXT_FIELDS: readonly TextField[] = ["question", "answer", "hint", "text", "explanation"];

/** Applies `fn` to every text field the card has. */
export function mapCardText<T extends CardInput>(card: T, fn: (text: string) => string): T {
  const next = { ...card } as Record<string, unknown>;
  for (const field of TEXT_FIELDS) {
    if (typeof next[field] === "string") next[field] = fn(next[field]);
  }
  return next as T;
}

/** The side a student sees first, blanks shown as their answers. */
export function cardPrompt(card: CardInput): string {
  if (card.type === "basic") return card.question;
  return parseCloze(card.text)
    .map((part) => (part.kind === "text" ? part.value : part.answer))
    .join("");
}

/** One plain line for lists and search. */
export function plainPreview(text: string): string {
  return text
    .replace(IMAGE, (_whole, alt: string) => (alt ? `[${alt}]` : "[image]"))
    .replace(/\\(?=[*_`#>$<~])/g, "")
    .replace(/[*_`#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Addresses of the images in a text, in order. */
export const imagePaths = (text: string) => [...text.matchAll(IMAGE)].map((match) => match[2]);

/** Two cards with the same key ask the same thing, about the same image. */
export function cardKey(card: CardInput): string {
  const prompt = card.type === "basic" ? card.question : card.text;
  return [plainPreview(prompt).toLowerCase(), ...imagePaths(prompt)].join(" ");
}

/** Makes single line breaks and one-line $$…$$ formulas show as people expect. */
export function toRenderableMarkdown(text: string): string {
  return text
    .replace(/^[ \t]*\$\$(?!\s*$)(.+?)\$\$[ \t]*$/gm, "\n$$$$\n$1\n$$$$\n")
    .replace(/([^\n])\n(?!\n)/g, "$1  \n");
}
