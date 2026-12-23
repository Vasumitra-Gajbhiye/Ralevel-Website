// Practice sets. Pure changes first, storage at the end. The device keeps a
// working copy, one for guests and one for each account.
// A set records where the student is, what they typed and how it was marked.
// Question text is fetched again each time and never stored.

import { keyFor, type Owner } from "@/lib/study/owner";
import { enqueue } from "@/lib/study/outbox";
import { MAX_SETS, toSetState } from "@/lib/study/sync-types";
import { isSectionId } from "../urls";
import type { AnswerInput, Feedback, QuestionRef, Seen, SetResponse } from "./types";

export type Attempt = {
  /** Unique to this submission. Sending it twice is still one attempt. */
  submission: string;
  answer: AnswerInput;
  correct: boolean;
  /** Whether the hint was open first. */
  hint: boolean;
  misconception?: string;
  at: number;
};

export type SessionItem = {
  ref: QuestionRef;
  section: string;
  skill: string;
  seen: Seen;
  /** Checks an idea missed on an earlier day. */
  review?: true;
  /** For an extra question, the ID of the one it follows. Never a first attempt. */
  retryOf?: string;
  /** What is typed or chosen but not yet marked. */
  draft?: AnswerInput;
  /** Set just before sending, so a retry after a failure uses the same one. */
  submission?: string;
  hint?: boolean;
  flagged?: boolean;
  skipped?: boolean;
  /** Taken out by staff. Never counts. */
  withdrawn?: boolean;
  attempt?: Attempt;
};

export type PracticeSession = {
  id: string;
  course: string;
  topics: string[];
  section?: string;
  explicitEdition?: boolean;
  items: SessionItem[];
  /** The question showing. Equal to `items.length` on the results. */
  index: number;
  startedAt: number;
  updatedAt: number;
};

/* --------------------------------- Changes -------------------------------- */

export function newSession(
  input: Pick<PracticeSession, "id" | "course" | "topics" | "section" | "explicitEdition">,
  items: SetResponse["items"],
  now: number,
): PracticeSession {
  return { ...input, items: items.map((item) => ({ ...item })), index: 0, startedAt: now, updatedAt: now };
}

const patch = (session: PracticeSession, id: string, change: Partial<SessionItem>): PracticeSession => ({
  ...session,
  items: session.items.map((item) => (item.ref.id === id ? { ...item, ...change } : item)),
});

const itemFor = (session: PracticeSession, id: string) => session.items.find((item) => item.ref.id === id);

export function saveDraft(session: PracticeSession, id: string, draft: AnswerInput): PracticeSession {
  // A changed answer is a new submission. One already marked can't change.
  return itemFor(session, id)?.attempt ? session : patch(session, id, { draft, submission: undefined });
}

export const startSubmission = (session: PracticeSession, id: string, submission: string) =>
  itemFor(session, id)?.submission ? session : patch(session, id, { submission });

/** Records the first marked answer. Anything after it changes nothing. */
export function recordAttempt(
  session: PracticeSession,
  id: string,
  {
    answer,
    submission,
    feedback,
    hint,
  }: { answer: AnswerInput; submission: string; feedback: Pick<Feedback, "correct" | "misconception">; hint?: boolean },
  now: number,
): PracticeSession {
  const item = itemFor(session, id);
  if (!item || item.attempt || item.withdrawn) return session;
  const attempt: Attempt = {
    submission,
    answer,
    correct: feedback.correct,
    hint: hint ?? !!item.hint,
    ...(feedback.misconception && { misconception: feedback.misconception.id }),
    at: now,
  };
  return patch(session, id, { attempt, draft: undefined, submission: undefined, skipped: undefined });
}

export const openHint = (session: PracticeSession, id: string) =>
  itemFor(session, id)?.attempt ? session : patch(session, id, { hint: true });

export const toggleFlag = (session: PracticeSession, id: string) =>
  patch(session, id, { flagged: itemFor(session, id)?.flagged ? undefined : true });

export const withdraw = (session: PracticeSession, ids: readonly string[]) =>
  ids.reduce((s, id) => patch(s, id, { withdrawn: true }), session);

/** Puts an extra question straight after the one it follows. */
export function addRetry(session: PracticeSession, afterId: string, item: SetResponse["items"][number]): PracticeSession {
  if (itemFor(session, item.ref.id)) return session;
  const at = session.items.findIndex((i) => i.ref.id === afterId);
  if (at < 0) return session;
  const retryOf = session.items[at].retryOf ?? afterId;
  const items = [...session.items.slice(0, at + 1), { ...item, retryOf }, ...session.items.slice(at + 1)];
  return { ...session, items, index: at + 1 };
}

/** The next question still to answer after this one, then the results. */
export function goNext(session: PracticeSession): PracticeSession {
  let index = session.index + 1;
  while (index < session.items.length && done(session.items[index])) index++;
  return { ...session, index: Math.min(index, session.items.length) };
}

const done = (item: SessionItem) => !!item.attempt || !!item.withdrawn || !!item.skipped;

export function skip(session: PracticeSession): PracticeSession {
  const item = session.items[session.index];
  return item && !item.attempt ? goNext(patch(session, item.ref.id, { skipped: true })) : goNext(session);
}

/** Opens one question again, such as a skipped one from the results. */
export function goTo(session: PracticeSession, id: string): PracticeSession {
  const index = session.items.findIndex((item) => item.ref.id === id);
  if (index < 0) return session;
  const item = session.items[index];
  return { ...(item.attempt ? session : patch(session, id, { skipped: undefined })), index };
}

export const finished = (session: PracticeSession) => session.index >= session.items.length;

/**
 * Which of its own questions a set is on, counting from 1. An extra question
 * counts as the one it follows. 0 once the set is finished.
 */
export function questionNumber(session: PracticeSession) {
  const item = session.items[session.index];
  if (!item) return 0;
  return setItems(session).findIndex((i) => i.ref.id === (item.retryOf ?? item.ref.id)) + 1;
}

/**
 * What another tab saved, seen from the question showing here. Two tabs share
 * answers without moving each other's place.
 */
export function rebase(stored: PracticeSession, mine: PracticeSession): PracticeSession {
  const id = mine.items[mine.index]?.ref.id;
  const index = id ? stored.items.findIndex((item) => item.ref.id === id) : stored.items.length;
  return { ...stored, index: index < 0 ? Math.min(mine.index, stored.items.length) : index };
}

/* --------------------------------- Results -------------------------------- */

/** The questions the set began with, leaving out extras and withdrawn ones. */
export const setItems = (session: PracticeSession) => session.items.filter((i) => !i.retryOf && !i.withdrawn);

export type Results = {
  /** First answers to new questions. */
  correct: number;
  attempted: number;
  /** Of those, how many had the hint open. */
  hinted: number;
  skipped: number;
  flagged: number;
  withdrawn: number;
  /** Questions answered in an earlier set. Kept out of the first-try score. */
  repeats: { correct: number; attempted: number };
  /** Extra questions tried after a miss. */
  retries: { correct: number; attempted: number };
  missed: SessionItem[];
  /** A mix-up shown by at least two first answers to new questions. */
  pattern: { misconception: string; count: number } | null;
};

export function results(session: PracticeSession): Results {
  const live = session.items.filter((i) => !i.withdrawn);
  const score = (items: SessionItem[]) => {
    const marked = items.filter((i) => i.attempt);
    return { attempted: marked.length, correct: marked.filter((i) => i.attempt!.correct).length };
  };
  const own = live.filter((i) => !i.retryOf);
  const first = own.filter((i) => i.seen === "new");
  const missed = own.filter((i) => i.attempt && !i.attempt.correct);
  const counts = new Map<string, number>();
  for (const { attempt } of first) {
    if (attempt && !attempt.correct && attempt.misconception) counts.set(attempt.misconception, (counts.get(attempt.misconception) ?? 0) + 1);
  }
  const [top] = [...counts].sort((a, b) => b[1] - a[1]);
  return {
    ...score(first),
    hinted: first.filter((i) => i.attempt?.hint).length,
    skipped: own.filter((i) => !i.attempt).length,
    flagged: live.filter((i) => i.flagged).length,
    withdrawn: session.items.length - live.length,
    repeats: score(own.filter((i) => i.seen === "repeat")),
    retries: score(live.filter((i) => i.retryOf)),
    missed,
    pattern: top && top[1] >= 2 ? { misconception: top[0], count: top[1] } : null,
  };
}

/* --------------------------------- Storage -------------------------------- */

export const SESSIONS_KEY = "ralevel.practiceSets";
export const SEEN_KEY = "ralevel.practiceSeen";
export const CHECKS_KEY = "ralevel.practiceChecks";
/** Fired on the window after a change, so parts of one page stay in step. */
export const PRACTICE_EVENT = "ralevel:practice";

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max = 100): value is string => typeof value === "string" && value.length <= max;
const optional = (value: unknown, is: (v: unknown) => boolean) => value === undefined || is(value);
const flag = (value: unknown) => optional(value, (v) => typeof v === "boolean");

const isAnswer = (value: unknown): value is AnswerInput =>
  isObject(value) && ["choice", "text", "unit"].every((key) => optional(value[key], (v) => text(v)));

const isAttempt = (value: unknown): value is Attempt =>
  isObject(value) &&
  text(value.submission) &&
  isAnswer(value.answer) &&
  typeof value.correct === "boolean" &&
  typeof value.hint === "boolean" &&
  optional(value.misconception, (v) => text(v)) &&
  Number.isFinite(value.at);

const isRef = (value: unknown): value is QuestionRef =>
  isObject(value) &&
  isSectionId(value.id) &&
  Number.isInteger(value.revision) &&
  optional(value.order, (v) => Array.isArray(v) && v.length <= 6 && v.every((c) => text(c, 4)));

const isItem = (value: unknown): value is SessionItem =>
  isObject(value) &&
  isRef(value.ref) &&
  isSectionId(value.section) &&
  isSectionId(value.skill) &&
  (value.seen === "new" || value.seen === "repeat") &&
  optional(value.review, (v) => v === true) &&
  optional(value.retryOf, isSectionId) &&
  optional(value.draft, isAnswer) &&
  optional(value.submission, (v) => text(v)) &&
  [value.hint, value.flagged, value.skipped, value.withdrawn].every(flag) &&
  optional(value.attempt, isAttempt);

const isSession = (value: unknown): value is PracticeSession =>
  isObject(value) &&
  text(value.id) &&
  text(value.course) &&
  Array.isArray(value.topics) &&
  value.topics.length <= 40 &&
  value.topics.every((t) => text(t, 16)) &&
  optional(value.section, isSectionId) &&
  flag(value.explicitEdition) &&
  Array.isArray(value.items) &&
  value.items.length > 0 &&
  value.items.length <= 60 &&
  value.items.every(isItem) &&
  Number.isInteger(value.index) &&
  (value.index as number) >= 0 &&
  (value.index as number) <= value.items.length &&
  Number.isFinite(value.startedAt) &&
  Number.isFinite(value.updatedAt);

function parse(raw: string | null): unknown {
  try {
    return JSON.parse(raw ?? "null");
  } catch {
    return null;
  }
}

/** Stored text to sets, newest first. Anything malformed is dropped. */
export function parseSessions(raw: string | null): PracticeSession[] {
  const value = parse(raw);
  return Array.isArray(value) ? value.filter(isSession).sort((a, b) => b.updatedAt - a.updatedAt) : [];
}

/** Stored text to when each question was last answered. */
export function parseSeen(raw: string | null): Record<string, number> {
  const value = parse(raw);
  if (!isObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, number] => isSectionId(e[0]) && Number.isFinite(e[1])),
  );
}

/** Stored text to the questions answered inside lessons, by section. */
export function parseChecks(raw: string | null): Record<string, PracticeSession> {
  const value = parse(raw);
  if (!isObject(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((e): e is [string, PracticeSession] => isSession(e[1])));
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  } finally {
    window.dispatchEvent(new Event(PRACTICE_EVENT));
  }
}

export const loadSessions = (owner: Owner) => parseSessions(read(keyFor(SESSIONS_KEY, owner)));
export const loadSession = (owner: Owner, id: string) => loadSessions(owner).find((s) => s.id === id) ?? null;

/** Whether the parts an account keeps are the same. */
const samePlace = (a: PracticeSession, b: PracticeSession) =>
  JSON.stringify({ ...toSetState(a), updatedAt: 0 }) === JSON.stringify({ ...toSetState(b), updatedAt: 0 });

/** Saves a set. One just `created` replaces an unfinished one about the same thing. */
export function storeSession(owner: Owner, session: PracticeSession, created = false) {
  const all = loadSessions(owner);
  const before = all.find((s) => s.id === session.id);
  const others = all.filter((s) => s !== before && (!created || finished(s) || !sameScope(s, session)));
  if (owner && !(before && samePlace(before, session))) {
    enqueue(owner, { type: "set", set: toSetState(session) });
    // The set this one replaces is over on every device.
    for (const s of all.filter((s) => s !== before && !others.includes(s))) {
      enqueue(owner, { type: "set", set: toSetState({ ...s, index: s.items.length, updatedAt: session.updatedAt }) });
    }
  }
  return write(keyFor(SESSIONS_KEY, owner), [session, ...others].slice(0, MAX_SETS));
}

const sameScope = (a: PracticeSession, b: PracticeSession) =>
  a.course === b.course && a.topics.join() === b.topics.join() && a.section === b.section;

/** When each question was last answered on this device. */
export const loadSeenTimes = (owner: Owner) => parseSeen(read(keyFor(SEEN_KEY, owner)));

/** Question IDs answered on this device, oldest first. */
export const loadSeen = (owner: Owner) =>
  Object.entries(loadSeenTimes(owner))
    .sort((a, b) => a[1] - b[1])
    .map(([id]) => id);

export const markSeen = (owner: Owner, id: string, now: number) =>
  write(keyFor(SEEN_KEY, owner), { ...loadSeenTimes(owner), [id]: now });

export const loadChecks = (owner: Owner) => parseChecks(read(keyFor(CHECKS_KEY, owner)));
export const loadCheck = (owner: Owner, place: string) => loadChecks(owner)[place] ?? null;
export const storeCheck = (owner: Owner, place: string, check: PracticeSession) =>
  write(keyFor(CHECKS_KEY, owner), { ...loadChecks(owner), [place]: check });

/** Replaces an account's working copy with what the account holds. */
export function storeAll(owner: string, { sets, checks, seen }: { sets: PracticeSession[]; checks: Record<string, PracticeSession>; seen: Record<string, number> }) {
  write(keyFor(SESSIONS_KEY, owner), sets);
  write(keyFor(CHECKS_KEY, owner), checks);
  write(keyFor(SEEN_KEY, owner), seen);
}

/** The newest set still in progress, for these topics when given. */
export const unfinished = (sessions: readonly PracticeSession[], course: string, topic?: string) =>
  sessions.find((s) => s.course === course && !finished(s) && (!topic || (s.topics.length === 1 && s.topics[0] === topic))) ?? null;
