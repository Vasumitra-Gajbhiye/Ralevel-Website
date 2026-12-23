// Keeps an account's working copy on this device in step with the account.
// Client-safe. Pure merging first, storage at the end.

import { loadSessions, loadChecks, loadSeenTimes, PRACTICE_EVENT, storeAll, type PracticeSession } from "@/lib/course/practice/session";
import { PAGES_KEY, READ_EVENT, READ_KEY } from "@/lib/course/read-marks";
import { READING_EVENT, READING_KEY } from "@/lib/course/reading";
import { SAVED_EVENT, SAVED_KEY, sameSection } from "@/lib/course/saved";
import { waiting } from "./outbox";
import { keyFor } from "./owner";
import { MAX_SETS, type Snapshot, type SyncOp } from "./sync-types";

/** Fired on the window after the account's copy has been put on the device. */
export const SYNCED_EVENT = "ralevel:study-synced";

/**
 * One set as the account and this device each have it. The newer one says where
 * the student is. Answers come from both, and the account's stand. What was
 * typed but not checked only ever exists here.
 */
export function mergeSet(theirs: PracticeSession | undefined, mine: PracticeSession | undefined): PracticeSession {
  if (!theirs || !mine) return (theirs ?? mine)!;
  const base = mine.updatedAt > theirs.updatedAt ? mine : theirs;
  return {
    ...base,
    items: base.items.map((item) => {
      const [a, b] = [theirs, mine].map((s) => s.items.find((i) => i.ref.id === item.ref.id));
      const attempt = a?.attempt ?? b?.attempt;
      if (attempt) {
        const { draft: _d, submission: _s, skipped: _k, ...rest } = item;
        return { ...rest, attempt };
      }
      return { ...item, ...(b?.draft && { draft: b.draft }), ...(b?.submission && { submission: b.submission }) };
    }),
  };
}

/** The account's copy with this device's unsent changes on top. */
export function overlay(snapshot: Snapshot, ops: readonly SyncOp[]): Snapshot {
  const next: Snapshot = { ...snapshot, marks: { ...snapshot.marks }, pages: { ...snapshot.pages }, readings: { ...snapshot.readings }, saved: [...snapshot.saved] };
  for (const op of ops) {
    if (op.type === "read") {
      const { [op.topicId]: _, ...topics } = next.marks[op.course] ?? {};
      next.marks[op.course] = op.read ? { ...topics, [op.topicId]: op.at } : topics;
    } else if (op.type === "page") {
      const { [op.page]: _, ...pages } = next.pages[op.course]?.[op.topicId] ?? {};
      next.pages[op.course] = { ...next.pages[op.course], [op.topicId]: op.done ? { ...pages, [op.page]: op.at } : pages };
    } else if (op.type === "place") {
      if (op.reading) next.readings[op.course] = op.reading;
      else delete next.readings[op.course];
    } else if (op.type === "save") {
      next.saved = next.saved.filter((s) => !sameSection(s, op.item));
      if (op.saved) next.saved.unshift(op.item);
    }
  }
  return next;
}

const put = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* The pages still work from the account. */
  }
};

/** Puts the account's copy on the device and tells the open page. */
export function applySnapshot(owner: string, snapshot: Snapshot) {
  const ops = waiting(owner);
  const next = overlay(snapshot, ops);
  const unsent = new Set(ops.flatMap((op) => (op.type === "set" ? [op.set.id] : [])));
  const mine = loadSessions(owner);
  const ids = [...new Set([...next.sets.map((s) => s.id), ...mine.filter((s) => unsent.has(s.id)).map((s) => s.id)])];
  const sets = ids
    .map((id) => mergeSet(next.sets.find((s) => s.id === id), mine.find((s) => s.id === id)))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SETS);

  const checks = { ...next.checks };
  for (const [place, check] of Object.entries(loadChecks(owner))) checks[place] = mergeSet(checks[place], check);
  // Answers still waiting to be saved count as seen here.
  const seen = { ...next.seen };
  // Another tab may have saved an answer after this copy was read.
  for (const [id, at] of Object.entries(loadSeenTimes(owner))) seen[id] = Math.max(seen[id] ?? 0, at);
  for (const op of ops) if (op.type === "attempt") seen[op.id] = Math.max(seen[op.id] ?? 0, op.at);

  storeAll(owner, { sets, checks, seen });
  put(keyFor(READ_KEY, owner), next.marks);
  put(keyFor(PAGES_KEY, owner), next.pages);
  put(keyFor(READING_KEY, owner), next.readings);
  put(keyFor(SAVED_KEY, owner), next.saved);
  for (const name of [READ_EVENT, READING_EVENT, SAVED_EVENT, PRACTICE_EVENT, SYNCED_EVENT]) window.dispatchEvent(new Event(name));
}
