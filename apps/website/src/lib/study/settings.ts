// A student's daily goal and time zone. `userId` is the UserData id.

import connectDB from "@/lib/mongodb";
import StudySettings from "@/models/studySettings";
import { isTimeZone } from "./days";
import { DEFAULT_GOAL, type DailyGoal } from "./goals";

export type Settings = { dailyGoal: DailyGoal; timeZone: string };

const DEFAULTS: Settings = { dailyGoal: DEFAULT_GOAL, timeZone: "UTC" };

/** The saved settings, or the defaults before anything is saved. */
export async function getSettings(userId: string): Promise<Settings> {
  await connectDB();
  const row = await StudySettings.findOne(
    { userId },
    { _id: 0, dailyGoal: 1, timeZone: 1 },
  ).lean<Partial<Settings> | null>();
  return {
    dailyGoal: row?.dailyGoal ?? DEFAULTS.dailyGoal,
    timeZone: isTimeZone(row?.timeZone) ? row.timeZone : DEFAULTS.timeZone,
  };
}

/**
 * The time zone to count days in: the browser's when it's a real one (saved
 * when it changes), otherwise the saved one.
 */
export async function resolveTimeZone(
  userId: string,
  browser: string | undefined,
): Promise<string> {
  const { timeZone } = await getSettings(userId);
  if (!isTimeZone(browser) || browser === timeZone) return timeZone;
  await StudySettings.updateOne(
    { userId },
    { $set: { timeZone: browser }, $setOnInsert: { dailyGoal: DEFAULT_GOAL } },
    { upsert: true },
  );
  return browser;
}

/** Saves the daily goal, and the browser's time zone when it's a real one. */
export async function setDailyGoal(
  userId: string,
  dailyGoal: DailyGoal,
  browser: string | undefined,
): Promise<void> {
  await connectDB();
  const timeZone = isTimeZone(browser) ? browser : undefined;
  await StudySettings.updateOne(
    { userId },
    {
      $set: { dailyGoal, ...(timeZone && { timeZone }) },
      ...(!timeZone && { $setOnInsert: { timeZone: DEFAULTS.timeZone } }),
    },
    { upsert: true },
  );
}
