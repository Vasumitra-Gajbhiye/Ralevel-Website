// What each student studied, one row per student per local day. Generic: the
// streak and goal work for every kind of content. `userId` is the UserData id.

import connectDB from "@/lib/mongodb";
import StudyActivity from "@/models/studyActivity";
import { localDay } from "./days";
import type { ActivityKind } from "./goals";
import { getSettings } from "./settings";
import { streak } from "./streak";

/** Study days read for the streak. */
export const STREAK_DAYS = 1000;

/**
 * Counts one item for each time in `ats`, on the local day it happened.
 * `$inc` upserts, so two tabs saving at once can't lose a count.
 */
export async function recordActivity(
  userId: string,
  kind: ActivityKind,
  ats: readonly Date[],
  timeZone: string,
  now = new Date(),
): Promise<void> {
  if (ats.length === 0) return;
  const byDay = Map.groupBy(ats, (at) => localDay(at, timeZone));
  await connectDB();
  await StudyActivity.bulkWrite(
    [...byDay].map(([day, items]) => ({
      updateOne: {
        filter: { userId, day },
        update: {
          $inc: { [`counts.${kind}`]: items.length },
          $set: { updatedAt: now },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

/**
 * Sets how many items were done on a day, for content that can be counted
 * again from its own records. Repeating it is safe, and it never goes down.
 */
export async function setActivity(
  userId: string,
  kind: ActivityKind,
  day: string,
  count: number,
  now = new Date(),
): Promise<void> {
  if (count < 1) return;
  await connectDB();
  await StudyActivity.updateOne(
    { userId, day },
    { $max: { [`counts.${kind}`]: count }, $set: { updatedAt: now } },
    { upsert: true },
  );
}

export type Today = {
  /** Consecutive study days, counting today or else yesterday. */
  streak: number;
  studiedToday: boolean;
  goal: number;
  /** Cards counted today. */
  doneToday: number;
  timeZone: string;
};

/** Today's streak and goal, in the student's saved time zone. */
export async function getToday(userId: string, now = new Date()): Promise<Today> {
  const { dailyGoal, timeZone } = await getSettings(userId);
  const today = localDay(now, timeZone);
  const [days, row] = await Promise.all([
    StudyActivity.find({ userId }, { _id: 0, day: 1 })
      .sort({ day: -1 })
      .limit(STREAK_DAYS)
      .lean<{ day: string }[]>(),
    StudyActivity.findOne({ userId, day: today }, { _id: 0, counts: 1 }).lean<{
      counts?: { cards?: number };
    } | null>(),
  ]);
  const current = streak(
    days.map((row) => row.day),
    today,
  );
  return {
    streak: current.days,
    studiedToday: current.studiedToday,
    goal: dailyGoal,
    doneToday: row?.counts?.cards ?? 0,
    timeZone,
  };
}
