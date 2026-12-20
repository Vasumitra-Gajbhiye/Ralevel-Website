import { createHash } from "crypto";
import { cardFingerprint } from "../diff";
import type { Card } from "../types";

/** Changes whenever anything a student could see on the card changes. */
export function cardVersion(card: Card): string {
  return createHash("sha256").update(cardFingerprint(card)).digest("hex").slice(0, 16);
}
