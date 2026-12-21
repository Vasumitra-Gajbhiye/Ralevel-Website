// Streak maths. Pure.

import { addDays } from "./days";

export type Streak = { days: number; studiedToday: boolean };

/**
 * Consecutive study days ending today, or yesterday when today has nothing
 * yet, so a streak stays alive until the day ends. `days` are the student's
 * study days as YYYY-MM-DD, newest first.
 */
export function streak(days: readonly string[], today: string): Streak {
  const studiedToday = days.includes(today);
  let expected = studiedToday ? today : addDays(today, -1);
  let count = 0;
  for (const day of days) {
    if (day > expected) continue; // a day ahead of today, after a time zone change
    if (day !== expected) break;
    count += 1;
    expected = addDays(expected, -1);
  }
  return { days: count, studiedToday };
}
