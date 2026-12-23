import type { PracticeSession } from "./session";

/** One lesson check: where its answer is kept, and the question it must be an answer to. */
export type TalliedCheck = { place: string; id: string; revision: number };

/**
 * How many of these lesson checks have a first answer, right or wrong. An
 * extra question after a miss adds nothing, and an answer to an older version
 * of the question no longer counts, as in the check itself.
 */
export const checkTally = (stored: Record<string, PracticeSession>, checks: readonly TalliedCheck[]) =>
  checks.filter(({ place, id, revision }) => {
    const first = stored[place]?.items[0];
    return !!first?.attempt && first.ref.id === id && first.ref.revision === revision;
  }).length;
