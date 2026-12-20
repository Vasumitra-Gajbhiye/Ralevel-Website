// One sitting with a set of cards. Pure and client-safe.

import type { Card } from "./types";

export const RATINGS = ["forgot", "almost", "got_it"] as const;
export type Rating = (typeof RATINGS)[number];

/** How many other cards come up before a forgotten one is asked again. */
const REPEAT_AFTER = 5;

export type StudySession = {
  total: number;
  /** Cards still to answer; the first one is on screen. */
  queue: Card[];
  /** Each card's first rating, which is the honest measure of recall. */
  first: Record<string, Rating>;
};

export const startSession = (cards: Card[]): StudySession => ({
  total: cards.length,
  queue: cards,
  first: {},
});

/** Rates the current card. A forgotten card comes back; any other is finished. */
export function rateCard(session: StudySession, rating: Rating): StudySession {
  const [current, ...queue] = session.queue;
  if (!current) return session;
  if (rating === "forgot") queue.splice(REPEAT_AFTER, 0, current);
  return {
    ...session,
    queue,
    first: current.id in session.first ? session.first : { ...session.first, [current.id]: rating },
  };
}

export const finishedCount = (session: StudySession) => session.total - session.queue.length;

export function countRatings(session: StudySession): Record<Rating, number> {
  const counts = { forgot: 0, almost: 0, got_it: 0 };
  for (const rating of Object.values(session.first)) counts[rating]++;
  return counts;
}
