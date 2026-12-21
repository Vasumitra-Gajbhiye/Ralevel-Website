// Every change to a lesson section or question. Pure: each function takes an
// item and returns the next one, or throws when the change isn't allowed. The
// store saves the result in one write.

import { isDeepStrictEqual } from "node:util";
import { ContentError } from "./errors";
import {
  hiddenUpTo,
  isHidden,
  latestRevision,
  liveRevision,
  revisionOf,
  shownRevision,
  type BlindSolution,
  type Body,
  type EventType,
  type Item,
  type ItemEvent,
  type Origin,
  type Person,
  type Reason,
} from "./types";

export type Actor = Person & {
  /** Approve, send back, restore and show again. Never true for automation. */
  canReview: boolean;
  origin: Exclude<Origin, "code">;
};

export const MAX_REVISIONS = 200;

const person = ({ userId, name }: Person): Person => ({ userId, name });

function log(item: Item, actor: Person, at: Date, type: EventType, revision: number, more: Partial<ItemEvent> = {}): Item {
  return { ...item, version: item.version + 1, history: [...item.history, { type, revision, by: person(actor), at, ...more }] };
}

function needReviewer(actor: Actor) {
  if (!actor.canReview || actor.origin !== "person") throw new ContentError(403, "Only a reviewer can do that.");
}

function waiting(item: Item, revision: number) {
  if (item.review?.status !== "waiting") throw new ContentError(409, "This isn’t waiting for review any more.", "stale");
  if (item.review.revision !== revision) {
    throw new ContentError(409, `Version ${revision} has been replaced by version ${item.review.revision}. Check that one.`, "stale");
  }
}

/* --------------------------------- Writing -------------------------------- */

export type DraftInput = { body: Body; note?: string; source?: string };

/** Saves unfinished work. Editing something that is waiting takes it out of review. */
export function saveDraft(item: Item, actor: Actor, { body, note = "", source = "" }: DraftInput, at: Date): Item {
  const pulled = item.review?.status === "waiting";
  const next: Item = {
    ...item,
    draft: {
      body,
      base: item.draft?.base ?? latestRevision(item),
      by: person(actor),
      at,
      note,
      source,
      origin: actor.origin,
    },
    review: pulled ? null : item.review,
  };
  // One line for a whole stretch of editing.
  if (item.draft?.by.userId === actor.userId && !pulled) return { ...next, version: item.version + 1 };
  return log(next, actor, at, "drafted", latestRevision(item) + 1);
}

/** Drops unfinished work. A revision that has never been decided goes back to waiting. */
export function discardDraft(item: Item, actor: Actor, at: Date): Item {
  if (!item.draft) throw new ContentError(409, "There’s no draft to discard.", "stale");
  const latest = latestRevision(item);
  const decided = item.review !== null || item.approvals.some((a) => a.revision === latest) || latest === 0;
  return log(
    { ...item, draft: null, review: decided ? item.review : { revision: latest, status: "waiting" } },
    actor,
    at,
    "discarded",
    latest + 1,
  );
}

/** Freezes a draft as a new revision and asks for a review. Earlier approvals never carry over. */
export function submit(item: Item, actor: Actor, input: DraftInput & { blind?: BlindSolution }, at: Date): Item {
  const latest = latestRevision(item);
  if (item.revisions.length >= MAX_REVISIONS) throw new ContentError(409, "This has too many versions to add another.");
  const before = revisionOf(item, latest);
  if (before && item.review?.status !== "sent_back" && isDeepStrictEqual(before.body, input.body)) {
    throw new ContentError(409, "Nothing has changed since the last version.");
  }
  const revision = latest + 1;
  return log(
    {
      ...item,
      draft: null,
      revisions: [
        ...item.revisions,
        {
          revision,
          body: input.body,
          by: person(actor),
          at,
          origin: actor.origin,
          note: input.note ?? "",
          source: input.source ?? "",
          ...(input.blind && { blind: input.blind }),
        },
      ],
      review: { revision, status: "waiting" },
    },
    actor,
    at,
    "submitted",
    revision,
    { ...(input.note && { note: input.note }) },
  );
}

/* -------------------------------- Reviewing ------------------------------- */

export function requestChanges(
  item: Item,
  actor: Actor,
  { revision, reasons, note, seconds, hide }: { revision: number; reasons: Reason[]; note: string; seconds?: number; hide?: boolean },
  at: Date,
): Item {
  needReviewer(actor);
  waiting(item, revision);
  const next = log({ ...item, review: { revision, status: "sent_back" } }, actor, at, "changes_requested", revision, {
    note,
    reasons,
    ...(seconds !== undefined && { seconds }),
  });
  return hide && shownRevision(next) && !isHidden(next) ? hideItem(next, actor, { reason: note }, at) : next;
}

/** Approves exactly this revision and gives it to students. */
export function approve(
  item: Item,
  actor: Actor,
  { revision, note, seconds }: { revision: number; note?: string; seconds?: number },
  at: Date,
): Item {
  needReviewer(actor);
  waiting(item, revision);
  const own = revisionOf(item, revision)!.by.userId === actor.userId;
  return log(
    { ...item, review: null, approvals: [...item.approvals, { revision, by: person(actor), at }] },
    actor,
    at,
    "approved",
    revision,
    { previous: liveRevision(item), ...(note && { note }), ...(seconds !== undefined && { seconds }), ...(own && { own }) },
  );
}

/**
 * Brings back an approved revision as a new one, so the numbers only go up and
 * sets that started with either keep the text they had. Work in progress stays.
 */
export function restore(item: Item, actor: Actor, { revision, note }: { revision: number; note: string }, at: Date): Item {
  needReviewer(actor);
  const old = revisionOf(item, revision);
  if (!old || !item.approvals.some((a) => a.revision === revision)) {
    throw new ContentError(409, "Only a version that was approved can be restored.");
  }
  if (liveRevision(item) === revision) throw new ContentError(409, "Students already have this version.");
  if (hiddenUpTo(item) >= revision) {
    throw new ContentError(409, "This version was hidden because of a mistake. Edit it and send it for review instead.");
  }
  if (item.review?.status === "waiting") {
    throw new ContentError(409, `Decide on version ${item.review.revision} first.`);
  }
  const next = latestRevision(item) + 1;
  return log(
    {
      ...item,
      revisions: [
        ...item.revisions,
        { ...old, revision: next, by: person(actor), at, origin: "person", note, restores: old.restores ?? revision },
      ],
      approvals: [...item.approvals, { revision: next, by: person(actor), at }],
      review: null,
    },
    actor,
    at,
    "restored",
    next,
    { note, previous: liveRevision(item) },
  );
}

/** Takes an item away from students now. Its answers stop counting. */
export function hideItem(item: Item, actor: Actor, { reason }: { reason: string }, at: Date): Item {
  if (actor.origin !== "person") throw new ContentError(403, "Only a person can do that.");
  if (isHidden(item)) throw new ContentError(409, "This is already hidden.", "stale");
  const revision = shownRevision(item);
  if (!revision) throw new ContentError(409, "Students can’t see this yet.");
  return log(
    { ...item, hidden: [...item.hidden, { revision, reason, by: person(actor), at }] },
    actor,
    at,
    "hidden",
    revision,
    { note: reason },
  );
}

/** Undoes hiding something that turned out to be right. */
export function showItem(item: Item, actor: Actor, { note }: { note: string }, at: Date): Item {
  needReviewer(actor);
  if (!isHidden(item)) throw new ContentError(409, "Students can already see this.", "stale");
  return log({ ...item, hidden: item.hidden.slice(0, -1) }, actor, at, "shown", item.hidden.at(-1)!.revision, { note });
}
