// Sends one deck: its images first, then the cards. Client-safe.

import type { CardInput } from "@/lib/validation/flashcards";
import { mapCardText } from "../text";
import { placeholdersIn, replacePlaceholders } from "./images";

const UPLOADS_AT_ONCE = 4;

export function imagesIn(cards: readonly CardInput[]): string[] {
  const refs = new Set<string>();
  for (const card of cards) {
    mapCardText(card, (text) => {
      for (const ref of placeholdersIn(text)) refs.add(ref);
      return text;
    });
  }
  return [...refs];
}

/**
 * Uploads the images the cards use and puts their addresses in. `uploaded` is
 * shared between decks and retries, so no image is sent twice.
 */
export async function uploadImages(
  cards: readonly CardInput[],
  upload: (ref: string) => Promise<string>,
  uploaded: Map<string, string>,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<CardInput[]> {
  const refs = imagesIn(cards);
  const queue = refs.filter((ref) => !uploaded.has(ref));
  let done = refs.length - queue.length;
  if (queue.length) onProgress(done, refs.length);

  const failures: { ref: string; error: unknown }[] = [];
  await Promise.all(
    Array.from({ length: UPLOADS_AT_ONCE }, async () => {
      for (let ref = queue.shift(); ref && !failures.length; ref = queue.shift()) {
        try {
          uploaded.set(ref, await upload(ref));
          onProgress(++done, refs.length);
        } catch (error) {
          failures.push({ ref, error });
        }
      }
    }),
  );

  const [failure] = failures;
  if (failure) {
    const at = cards.findIndex((card) => imagesIn([card]).includes(failure.ref));
    const reason = failure.error instanceof Error ? failure.error.message : "Upload failed";
    throw new Error(`Card ${at + 1}'s image couldn't be uploaded: ${reason}`);
  }
  return cards.map((card) => mapCardText(card, (text) => replacePlaceholders(text, uploaded)));
}
