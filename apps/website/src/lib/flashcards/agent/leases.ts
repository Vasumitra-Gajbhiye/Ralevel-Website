// Who has which piece of work. Work is leased, never assigned for good:
// whatever a run leaves behind, the next one picks up.

import FlashcardTask, { type TaskKind } from "@/models/flashcardTask";
import mongoose from "mongoose";
import { FlashcardError } from "../errors";
import { findActivePlan } from "./plans";
import { haltMessage, leaseEnd, releaseTasks } from "./runs";
import type { Settled } from "./topics";

export type TaskDoc = Settled & {
  _id: mongoose.Types.ObjectId;
  key: string;
  kind: TaskKind;
  planId: string;
  topicId: string;
  deckId: string;
  runId: string;
  leaseUntil: Date | null;
  state: "open" | "done";
  notes: string;
  updatedAt: Date;
};

const isDuplicateKey = (error: unknown) => (error as { code?: number } | null)?.code === 11000;

export const claimable = (runId: string) => ({
  state: "open",
  $or: [{ leaseUntil: null }, { leaseUntil: { $lte: new Date() } }, { runId }],
});

/**
 * A pause ends leases after setting its switch, so work taken in between is
 * only seen by looking again. Gives everything back if the run has to stop.
 */
export async function mayKeep(runId: string, planId: string): Promise<boolean> {
  if (!(await haltMessage(runId)) && (!planId || (await findActivePlan(planId)))) return true;
  await releaseTasks({ runId });
  return false;
}

/**
 * Leases a task to this run, making it if it's new. Null when another run has
 * it or it's done: the upsert then hits the unique key.
 */
export async function claimTask(
  runId: string,
  {
    key,
    kind,
    planId = "",
    topicId = "",
    deckId = "",
  }: { key: string; kind: TaskKind; planId?: string; topicId?: string; deckId?: string },
): Promise<TaskDoc | null> {
  let task: TaskDoc | null;
  try {
    task = await FlashcardTask.findOneAndUpdate(
      { key, ...claimable(runId) },
      { $set: { runId, leaseUntil: leaseEnd() }, $setOnInsert: { kind, planId, topicId, deckId } },
      { upsert: true, returnDocument: "after" },
    ).lean<TaskDoc>();
  } catch (error) {
    if (isDuplicateKey(error)) return null;
    throw error;
  }
  return (await mayKeep(runId, planId)) ? task : null;
}

/** The run's own task, with a fresh lease. Refuses one that another run has taken over. */
export async function holdTask(runId: string, taskId: string, kind?: TaskKind): Promise<TaskDoc> {
  const task = mongoose.Types.ObjectId.isValid(taskId)
    ? await FlashcardTask.findOneAndUpdate(
        { _id: taskId, runId, state: "open", ...(kind ? { kind } : {}) },
        { $set: { leaseUntil: leaseEnd() } },
        { returnDocument: "after" },
      ).lean<TaskDoc | null>()
    : null;
  if (!task) {
    throw new FlashcardError(
      409,
      "Nothing was saved. This run doesn't have that task: it's finished, or another run has taken it over. Call next_task.",
    );
  }
  return task;
}

/** Closes a finished task, unless another run has taken it meanwhile. */
export const closeTask = (runId: string, task: TaskDoc) =>
  FlashcardTask.updateOne(
    { _id: task._id, ...claimable(runId) },
    { $set: { state: "done", leaseUntil: null } },
  );

/** Lets go of a task that's still to be done. */
export const releaseTask = (runId: string, task: TaskDoc) =>
  FlashcardTask.updateOne({ _id: task._id, runId }, { $set: { leaseUntil: new Date() } });

/** A short "what now" for after a save. Ends the run's leases if it has to stop. */
export async function afterSave(runId: string, planId: string, otherwise: string): Promise<string> {
  const halted = await haltMessage(runId);
  if (halted) {
    await releaseTasks({ runId });
    return halted;
  }
  if (!planId || (await findActivePlan(planId))) return otherwise;
  await releaseTasks({ planId });
  return "This plan was paused. Call next_task.";
}
