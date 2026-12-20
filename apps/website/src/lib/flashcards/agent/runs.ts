// Runs: one per chat. Every tool call names its run, so later phases can tell
// who wrote a card and who may check it.

import connectDB from "@/lib/mongodb";
import FlashcardRun from "@/models/flashcardRun";
import { randomInt } from "crypto";
import { FlashcardError } from "../errors";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const RUN_ID = /^run_[a-z0-9]{12}$/;
const LAST_SEEN_EVERY_MS = 30_000;

const newRunId = () =>
  `run_${Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export async function startRun(): Promise<string> {
  await connectDB();
  const now = new Date();
  const runId = newRunId();
  await FlashcardRun.create({ _id: runId, startedAt: now, lastSeenAt: now });
  return runId;
}

/** Refuses an unknown or stopped run, and notes that this one is still active. */
export async function requireRun(runId: string): Promise<void> {
  const unknown = () =>
    new FlashcardError(400, "That runId doesn't exist. Use the one start_run gave you.");
  if (!RUN_ID.test(runId)) throw unknown();

  await connectDB();
  const run = await FlashcardRun.findById(runId, { stoppedAt: 1, lastSeenAt: 1 }).lean<{
    stoppedAt?: Date | null;
    lastSeenAt: Date;
  } | null>();
  if (!run) throw unknown();
  if (run.stoppedAt) {
    throw new FlashcardError(
      409,
      "This run was stopped. Write a short report and end; don't call more tools.",
    );
  }

  const now = new Date();
  if (now.getTime() - run.lastSeenAt.getTime() >= LAST_SEEN_EVERY_MS) {
    await FlashcardRun.updateOne({ _id: runId }, { $max: { lastSeenAt: now } });
  }
}

/** Call before handing over a deck's answers: this run can no longer check it blind. */
export async function markDeckSeen(runId: string, deckId: string): Promise<void> {
  await FlashcardRun.updateOne({ _id: runId }, { $addToSet: { seenDecks: deckId } });
}
