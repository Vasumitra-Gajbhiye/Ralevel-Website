// Client-safe.

/** GET /api/study/today. */
export type TodayResponse = {
  streak: number;
  studiedToday: boolean;
  goal: number;
  doneToday: number;
  /** Live cards due now, from every deck. */
  dueNow: number;
  /** When the next card is due after those, as an ISO time. */
  nextDue: string | null;
};
