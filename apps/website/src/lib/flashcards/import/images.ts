// Until an imported image is uploaded, cards point at it with a placeholder.
// It is as long as the final address, so length limits checked before the
// upload still hold after it. Client-safe.

const PREFIX = "anki-image:";
/** Length of /flashcard_images/<32 characters>.webp */
const LENGTH = 55;
const PLACEHOLDER = /anki-image:\d{44}/g;

export const placeholderImage = (index: number) =>
  PREFIX + String(index).padStart(LENGTH - PREFIX.length, "0");

export const isPlaceholderImage = (src: string) => /^anki-image:\d{44}$/.test(src);

export const placeholdersIn = (text: string): string[] => text.match(PLACEHOLDER) ?? [];

export const replacePlaceholders = (text: string, paths: ReadonlyMap<string, string>) =>
  text.replace(PLACEHOLDER, (ref) => paths.get(ref) ?? ref);
