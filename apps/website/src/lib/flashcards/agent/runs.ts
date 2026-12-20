// Runs: one per chat. Every tool call names its run, so we can tell who wrote
// a card and who may check it. Also what makes runs stop: one run, or all.

import connectDB from "@/lib/mongodb";
import FlashcardAgentControl from "@/models/flashcardAgentControl";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardRun from "@/models/flashcardRun";
import FlashcardTask from "@/models/flashcardTask";
import { randomInt } from "crypto";
import { FlashcardError } from "../errors";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const RUN_ID = /^run_[a-z0-9]{12}$/;
const LAST_SEEN_EVERY_MS = 30_000;
const CONTROL_ID = "duet";

/** How long a run keeps a task without calling anything. */
export const LEASE_MINUTES = 45;
/** The same, for a card being checked. */
export const CLAIM_MINUTES = 30;
export const MAX_CARDS_PER_RUN = 20;
export const MAX_CHECKS_PER_RUN = 30;
export const MAX_OUTLINES_PER_RUN = 1;

export const leaseEnd = (now = new Date()) => new Date(now.getTime() + LEASE_MINUTES * 60_000);

export const claimEnd = (now = new Date()) => new Date(now.getTime() + CLAIM_MINUTES * 60_000);

const newRunId = () =>
  `run_${Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export async function startRun(): Promise<string> {
  await connectDB();
  const now = new Date();
  const runId = newRunId();
  await FlashcardRun.create({ _id: runId, startedAt: now, lastSeenAt: now });
  return runId;
}

export type RunDoc = {
  stoppedAt?: Date | null;
  lastSeenAt: Date;
  cardsWritten: number;
  cardsChecked: number;
  outlines: number;
};

export async function findRun(runId: string): Promise<RunDoc> {
  await connectDB();
  const run = RUN_ID.test(runId)
    ? await FlashcardRun.findById(runId, { seenDecks: 0 }).lean<RunDoc | null>()
    : null;
  if (!run) {
    throw new FlashcardError(400, "That runId doesn't exist. Use the one start_run gave you.");
  }
  return run;
}

const STOPPED = "This run was stopped. Write a short report and end; don't call more tools.";

/**
 * Refuses an unknown or stopped run, and notes that this one is still active,
 * which also renews its leases. `writes` refuses while everything is paused.
 */
export async function requireRun(runId: string, { writes = false } = {}): Promise<void> {
  const run = await findRun(runId);
  if (run.stoppedAt) throw new FlashcardError(409, STOPPED);
  if (writes) {
    const paused = await pausedMessage();
    if (paused) throw new FlashcardError(409, `Nothing was saved. ${paused}`);
  }

  const now = new Date();
  if (now.getTime() - run.lastSeenAt.getTime() >= LAST_SEEN_EVERY_MS) {
    await Promise.all([
      FlashcardRun.updateOne({ _id: runId }, { $max: { lastSeenAt: now } }),
      // Only leases that still hold: pausing ends them for good.
      FlashcardTask.updateMany(
        { runId, state: "open", leaseUntil: { $gt: now } },
        { $set: { leaseUntil: leaseEnd(now) } },
      ),
      FlashcardCardRecord.updateMany(
        { "claim.runId": runId, "claim.until": { $gt: now } },
        { $set: { "claim.until": claimEnd(now) } },
      ),
    ]);
  }
}

/** Call before handing over a deck's answers: this run can no longer check it blind. */
export async function markDeckSeen(runId: string, deckId: string): Promise<void> {
  await FlashcardRun.updateOne({ _id: runId }, { $addToSet: { seenDecks: deckId } });
}

export async function decksSeenBy(runId: string): Promise<Set<string>> {
  const run = await FlashcardRun.findById(runId, { seenDecks: 1 }).lean<{
    seenDecks?: string[];
  } | null>();
  return new Set(run?.seenDecks);
}

/* --------------------------------- Limits --------------------------------- */

/** Counts cards before they're saved, so calls at the same time can't pass the limit. */
export async function reserveCards(runId: string, count: number): Promise<void> {
  const { matchedCount } = await FlashcardRun.updateOne(
    { _id: runId, cardsWritten: { $lte: MAX_CARDS_PER_RUN - count } },
    { $inc: { cardsWritten: count } },
  );
  if (matchedCount > 0) return;
  const left = Math.max(0, MAX_CARDS_PER_RUN - (await findRun(runId)).cardsWritten);
  throw new FlashcardError(
    409,
    left
      ? `Nothing was saved. This run can write ${left} more for plans, so send ${left} at most.`
      : `Nothing was saved. This run has written its ${MAX_CARDS_PER_RUN} cards for plans. Call next_task.`,
  );
}

export const returnCards = (runId: string, count: number) =>
  FlashcardRun.updateOne({ _id: runId }, { $inc: { cardsWritten: -count } });

export const countChecks = (runId: string, count: number) =>
  FlashcardRun.updateOne({ _id: runId }, { $inc: { cardsChecked: count } });

export const countOutline = (runId: string) =>
  FlashcardRun.updateOne({ _id: runId }, { $inc: { outlines: 1 } });

/* ----------------------------- Pause and stop ----------------------------- */

/**
 * Ends leases and card claims now, so other runs can carry on with the work. Each
 * keeps its runId until another run takes it, so the same run can continue after
 * a pause.
 */
export async function releaseTasks(filter: { runId?: string; planId?: string } = {}) {
  const now = new Date();
  await FlashcardTask.updateMany(
    { ...filter, state: "open", leaseUntil: { $gt: now } },
    { $set: { leaseUntil: now } },
  );
  const { runId, planId } = filter;
  const decks = planId ? await FlashcardDeck.distinct("_id", { "duet.planId": planId }) : null;
  await FlashcardCardRecord.updateMany(
    {
      ...(runId ? { "claim.runId": runId } : {}),
      ...(decks ? { deckId: { $in: decks.map(String) } } : {}),
      "claim.until": { $gt: now },
    },
    { $set: { "claim.until": now } },
  );
}

export type Control = { paused: boolean; pausedAt: Date | null; pausedBy: string; reason: string };

export async function getControl(): Promise<Control> {
  await connectDB();
  const doc = await FlashcardAgentControl.findById(CONTROL_ID, { _id: 0 }).lean<Control | null>();
  return doc ?? { paused: false, pausedAt: null, pausedBy: "", reason: "" };
}

/** The switch goes first. Anyone taking a task meanwhile looks at it again afterwards. */
export async function setPaused(paused: boolean, by: string, reason = ""): Promise<void> {
  await connectDB();
  await FlashcardAgentControl.updateOne(
    { _id: CONTROL_ID },
    {
      $set: paused
        ? { paused, pausedAt: new Date(), pausedBy: by, reason }
        : { paused, pausedAt: null, pausedBy: "", reason: "" },
    },
    { upsert: true },
  );
  if (paused) await releaseTasks();
}

async function pausedMessage(): Promise<string | null> {
  const { paused, reason } = await getControl();
  if (!paused) return null;
  return `All runs are paused${reason ? ` ("${reason}")` : ""}. Write a short report and end. Don't resume them yourself.`;
}

/** Why this run should end now, if it should. */
export async function haltMessage(runId: string): Promise<string | null> {
  const [paused, run] = await Promise.all([pausedMessage(), findRun(runId)]);
  return run.stoppedAt ? STOPPED : paused;
}

/** Safe to repeat, so it doesn't mind a run that's already stopped. */
export async function stopRun(runId: string, reason: string): Promise<void> {
  await findRun(runId);
  await FlashcardRun.updateOne(
    { _id: runId, stoppedAt: null },
    { $set: { stoppedAt: new Date(), stopReason: reason } },
  );
  await releaseTasks({ runId });
}
