// What a signed-in student's browser sends to their account and gets back.
// Client-safe. The device keeps a working copy, so study carries on offline.

import type { AttemptInput } from "@/lib/course/practice/record";
import type { PracticeSession, SessionItem } from "@/lib/course/practice/session";
import type { PagesDone, ReadMarks } from "@/lib/course/read-marks";
import type { Reading } from "@/lib/course/reading";
import type { SavedSection } from "@/lib/course/saved";

/** A set's place, without answers or anything typed but not checked. */
export type SetState = Omit<PracticeSession, "items"> & {
  items: Omit<SessionItem, "attempt" | "draft" | "submission">[];
};

/** One change. Each can be sent twice, or late, without harm. */
export type SyncOp =
  /** An answer that was marked but not saved, or that was given before signing in. */
  | ({ type: "attempt"; course: string; at: number } & AttemptInput)
  | { type: "set"; set: SetState }
  | { type: "read"; course: string; topicId: string; read: boolean; at: number }
  /** One page of a lesson, ticked or not. */
  | { type: "page"; course: string; topicId: string; page: string; done: boolean; at: number }
  /** Null clears the course's place. */
  | { type: "place"; course: string; reading: Reading | null; at: number }
  | { type: "save"; item: SavedSection; saved: boolean; at: number };

/** Two changes with the same key are about the same thing, so only the newest is sent. */
export function opKey(op: SyncOp): string {
  switch (op.type) {
    case "attempt":
      return `attempt:${op.submission}`;
    case "set":
      return `set:${op.set.id}`;
    case "read":
      return `read:${op.course}/${op.topicId}`;
    case "page":
      return `page:${op.course}/${op.topicId}/${op.page}`;
    case "place":
      return `place:${op.course}`;
    case "save":
      return `save:${op.item.course}/${op.item.topicId}#${op.item.section}`;
  }
}

/** Everything the pages keep on the device, as the account has it. */
export type Snapshot = {
  /** Newest first, with their answers. */
  sets: PracticeSession[];
  /** Questions answered inside lessons, by "course/topic#section". */
  checks: Record<string, PracticeSession>;
  /** When each question was last answered. */
  seen: Record<string, number>;
  marks: ReadMarks;
  pages: PagesDone;
  readings: Record<string, Reading>;
  saved: SavedSection[];
};

/** Changes in one request. */
export const MAX_OPS = 60;
/** Sets a device keeps. Older ones stay in the account's records. */
export const MAX_SETS = 20;

export function toSetState(session: PracticeSession): SetState {
  return { ...session, items: session.items.map(({ attempt: _a, draft: _d, submission: _s, ...item }) => item) };
}

/** The set ID for a question answered inside a lesson. */
export const CHECK_PREFIX = "check:";
