// A guest's answers, kept on their device so that what they missed can come
// back tomorrow. An account keeps its own, so this is only for guests.

import { localDay } from "@/lib/study/days";
import { browserTimeZone } from "@/lib/study/owner";
import { CHECK_PREFIX } from "@/lib/study/sync-types";
import type { AttemptInput } from "./record";
import { loadChecks, loadSessions, type PracticeSession, type SessionItem } from "./session";

export type LoggedAnswer = AttemptInput & { course: string; at: number; day: string };

export const LOG_KEY = "ralevel.practiceLog";
/** Far more than one browser is likely to need before signing in. */
const MAX = 400;

export const localToday = (now: number) => localDay(new Date(now), browserTimeZone() ?? "UTC");

function toAnswer(course: string, set: string, item: SessionItem): LoggedAnswer[] {
  const { attempt, ref, retryOf } = item;
  if (!attempt) return [];
  return [
    {
      course,
      submission: attempt.submission,
      set,
      id: ref.id,
      revision: ref.revision,
      ...(ref.order && { order: ref.order }),
      answer: attempt.answer,
      hint: attempt.hint,
      ...(retryOf && { extra: true }),
      at: attempt.at,
      day: localToday(attempt.at),
    },
  ];
}

const isLogged = (value: unknown): value is LoggedAnswer => {
  const a = value as LoggedAnswer | null;
  return (
    !!a &&
    typeof a.course === "string" &&
    typeof a.submission === "string" &&
    typeof a.set === "string" &&
    typeof a.id === "string" &&
    Number.isInteger(a.revision) &&
    !!a.answer &&
    typeof a.answer === "object" &&
    typeof a.hint === "boolean" &&
    Number.isFinite(a.at) &&
    /^\d{4}-\d{2}-\d{2}$/.test(a.day)
  );
};

function read(): LoggedAnswer[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LOG_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter(isLogged) : [];
  } catch {
    return [];
  }
}

export function logAnswer(course: string, set: string, item: SessionItem) {
  try {
    const known = read();
    const fresh = toAnswer(course, set, item).filter((a) => !known.some((k) => k.submission === a.submission));
    if (fresh.length) localStorage.setItem(LOG_KEY, JSON.stringify([...known, ...fresh].slice(-MAX)));
  } catch {
    /* Practice works without storage. */
  }
}

/** Everything a guest has answered here, oldest first, including what an older set still holds. */
export function loadLog(): LoggedAnswer[] {
  const from = (set: string, session: PracticeSession) => session.items.flatMap((item) => toAnswer(session.course, set, item));
  const all = [
    ...read(),
    ...loadSessions(null).flatMap((s) => from(s.id, s)),
    ...Object.entries(loadChecks(null)).flatMap(([place, check]) => from(CHECK_PREFIX + place, check)),
  ];
  return [...new Map(all.map((a) => [a.submission, a])).values()].sort((a, b) => a.at - b.at);
}

