// When a card comes back, using FSRS (the algorithm Anki offers). Pure.

import { createEmptyCard, fsrs, Rating as Grade, type Card as FsrsCard } from "ts-fsrs";
import type { Rating } from "./session";

const HOUR = 60 * 60 * 1000;

/** Cards due soon count as due, so studying a bit earlier each day still works. */
const EARLY = 8 * HOUR;
/** Ratings closer together than this belong to the same day's study. */
const SAME_DAY = 12 * HOUR;

// Whole days only: a sitting already repeats forgotten cards. A-levels last two
// years, so no card waits longer than about six months.
const scheduler = fsrs({ enable_short_term: false, maximum_interval: 180 });

const GRADES = { forgot: Grade.Again, almost: Grade.Hard, got_it: Grade.Good } as const;

export type Schedule = {
  due: Date;
  lastReview: Date;
  interval: number;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: number;
};

const toFsrs = (schedule: Schedule): FsrsCard => ({
  due: schedule.due,
  last_review: schedule.lastReview,
  scheduled_days: schedule.interval,
  stability: schedule.stability,
  difficulty: schedule.difficulty,
  reps: schedule.reps,
  lapses: schedule.lapses,
  state: schedule.state,
  elapsed_days: 0,
  learning_steps: 0,
});

/**
 * The schedule after a rating, or the same object when the rating changes
 * nothing: one that was already counted, or a second look on the same day.
 * Forgetting a card later that day does count, unless it's due tomorrow anyway.
 */
export function applyRating(current: Schedule | null, rating: Rating, at: Date): Schedule {
  if (current) {
    const since = at.getTime() - current.lastReview.getTime();
    if (since <= 0) return current;
    if (since < SAME_DAY && (rating !== "forgot" || current.interval <= 1)) return current;
  }
  const { card } = scheduler.next(
    current ? toFsrs(current) : createEmptyCard(at),
    at,
    GRADES[rating],
  );
  return {
    due: card.due,
    lastReview: at,
    interval: card.scheduled_days,
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
  };
}

/** Cards due at or before this count as due now. */
export const dueBy = (now = new Date()) => new Date(now.getTime() + EARLY);
