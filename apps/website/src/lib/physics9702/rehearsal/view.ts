import "server-only";

import { analyticsPolicy } from "@/lib/analytics/policy";
import { currentQuestions, practiceCourse } from "@/lib/course/practice/bank";
import { reportMode } from "@/lib/course/report-policy";
import { localPilotTools } from "@/lib/physics9702/pilot";
import { COURSE } from "./accounts";
import { PILOT_TOPIC } from "./content";
import { accountsClosed } from "./session";
import { isRehearsalUri } from "./target";
import type { ServerView } from "./view-types";

/** The name at the end of a database address, and nothing else from it. */
export function databaseName(uri: string | undefined): string {
  const name = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?/]+)/.exec(uri ?? "")?.[1] ?? "";
  return /^[\w-]{1,64}$/.test(name) ? name : "unknown";
}

/**
 * Which database, versions and switches this site is running with, for the
 * preflight and the browser check. Null unless the local pilot is on, so on
 * the live site there is nothing to ask.
 */
export async function rehearsalView(): Promise<ServerView | null> {
  if (!localPilotTools()) return null;
  const live = await practiceCourse(COURSE);
  const lesson = live?.lessons.find((l) => l.topicId === PILOT_TOPIC);
  const bank = live?.banks.find((b) => b.topicId === PILOT_TOPIC);
  const { live: reporting, reason } = analyticsPolicy();
  return {
    pilot: true,
    database: databaseName(process.env.MONGODB_URI),
    rehearsal: isRehearsalUri(process.env.MONGODB_URI),
    analytics: { live: reporting, reason },
    redis: process.env.REDIS_ENABLED !== "false",
    reports: reportMode(),
    accountsClosed: accountsClosed(),
    years: live?.edition.years ?? "",
    sections: (lesson?.sections ?? []).map((s) => ({ id: s.id, revision: s.revision ?? 1 })),
    questions: bank ? currentQuestions(bank).length : 0,
    current: bank ? currentQuestions(bank).map((q) => ({ id: q.id, revision: q.revision })) : [],
  };
}
