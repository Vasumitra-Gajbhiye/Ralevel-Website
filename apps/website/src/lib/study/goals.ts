// Client-safe.

/** The daily goals a student can pick, in cards. */
export const DAILY_GOALS = [10, 20, 50, 100] as const;
export type DailyGoal = (typeof DAILY_GOALS)[number];
export const DEFAULT_GOAL: DailyGoal = 20;

/** Kinds of content that make a study day. Only cards count towards the daily goal. */
export const ACTIVITY_KINDS = ["cards", "questions"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
