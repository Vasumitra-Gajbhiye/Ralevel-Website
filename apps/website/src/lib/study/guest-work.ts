// Work done on a device before signing in. It joins an account only when the
// student says so, because a shared computer may hold someone else's.
// Client-safe.

import { loadLog, LOG_KEY } from "@/lib/course/practice/log";
import { CHECKS_KEY, loadSessions, SEEN_KEY, SESSIONS_KEY } from "@/lib/course/practice/session";
import { loadMarks, loadPages, PAGES_KEY, READ_KEY } from "@/lib/course/read-marks";
import { loadReadings, READING_KEY } from "@/lib/course/reading";
import { loadSaved, SAVED_KEY } from "@/lib/course/saved";
import { keyFor } from "./owner";
import { type SyncOp, toSetState } from "./sync-types";

export type GuestWork = {
  answers: number;
  read: number;
  pages: number;
  saved: number;
  /** When the newest of it was done. */
  at: number;
  ops: SyncOp[];
};

/** What a guest left on this device, or null when there is nothing worth keeping. */
export function guestWork(): GuestWork | null {
  const answers = loadLog();
  const marks = Object.entries(loadMarks(null)).flatMap(([course, topics]) =>
    Object.entries(topics).map(([topicId, at]): SyncOp & { at: number } => ({ type: "read", course, topicId, read: true, at })),
  );
  const pages = Object.entries(loadPages(null)).flatMap(([course, topics]) =>
    Object.entries(topics).flatMap(([topicId, done]) =>
      Object.entries(done).map(([page, at]): SyncOp & { at: number } => ({ type: "page", course, topicId, page, done: true, at })),
    ),
  );
  const saved = loadSaved(null);
  if (!answers.length && !marks.length && !pages.length && !saved.length) return null;
  const ops: SyncOp[] = [
    ...answers.map(({ day: _, ...answer }): SyncOp => ({ type: "attempt", ...answer })),
    ...loadSessions(null).map((set): SyncOp => ({ type: "set", set: toSetState(set) })),
    ...marks,
    ...pages,
    ...Object.entries(loadReadings(null)).map(([course, reading]): SyncOp => ({ type: "place", course, reading, at: reading.at })),
    ...saved.map((item): SyncOp => ({ type: "save", item, saved: true, at: item.at })),
  ];
  return {
    answers: answers.length,
    read: marks.length,
    pages: pages.length,
    saved: saved.length,
    at: Math.max(...[...answers, ...marks, ...pages, ...saved].map((x) => x.at)),
    ops,
  };
}

/** Once an account has it. */
export function forgetGuestWork() {
  for (const key of [LOG_KEY, SESSIONS_KEY, CHECKS_KEY, SEEN_KEY, READ_KEY, PAGES_KEY, READING_KEY, SAVED_KEY]) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* Adding it again would change nothing. */
    }
  }
}

const LEFT_KEY = "ralevel.guestWorkLeft";

/** Whether this account already said no to this work, or to anything older. */
export function wasLeft(owner: string, work: GuestWork) {
  try {
    return Number(localStorage.getItem(keyFor(LEFT_KEY, owner))) >= work.at;
  } catch {
    return false;
  }
}

export function leaveWork(owner: string, work: GuestWork) {
  try {
    localStorage.setItem(keyFor(LEFT_KEY, owner), String(work.at));
  } catch {
    /* It will be offered again. */
  }
}
