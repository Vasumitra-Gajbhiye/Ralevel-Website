import "server-only";
import connectDB from "@/lib/mongodb";
import CourseDraftJob from "@/models/courseDraftJob";
import { randomUUID } from "node:crypto";
import { parseBudget, priceOf, tokensOf } from "../budget";
import { ContentError } from "../errors";
import { listItems } from "../store";
import type { Body, ItemKind } from "../types";
import { assertRunning, available, claim, emptyQueue, LIMITS, type Queue, type Usage } from "./queue";
import { course, syllabus } from "./topics";

// Two additional document shapes in coursedraftjobs. Namespaced IDs and
// queueFor keep them out of the legacy rehearsal queries by course/status.
// Keep bodies out of the shared lease list and audit trail.
type Board = Queue & { _id: string; version: number; changedBy?: string; changedAt?: Date };
export type Ticket = { checkId: string; kind: ItemKind; taskId: string; expires: number; body: Body; version: number };
export type Receipt = Pick<Ticket, "checkId" | "kind"> & { itemId: string; revision: number; wanted?: string };
export type Run = Usage & {
  _id: string; queueFor: string; stopped: boolean; busyUntil: number;
  events: { at: Date; action: string; taskId?: string; topicId?: string; ref?: string }[];
  tickets: Ticket[]; receipts: Receipt[];
};

async function jobs<T extends Board | Run>() {
  const db = await connectDB();
  return db.connection.db!.collection<T>(CourseDraftJob.collection.name);
}

const boardId = "notes:queue:" + course;
export async function board(): Promise<Board> {
  return await (await jobs<Board>()).findOne({ _id: boardId }) ?? { ...emptyQueue(), _id: boardId, version: 0 };
}

export async function configure(change: { paused: boolean } | { topics: string[] }, by: string) {
  const collection = await jobs<Board>();
  if ("topics" in change) change.topics.forEach(syllabus);
  // A staff change revokes outstanding leases. An old hand-in cannot survive
  // a pause followed by a restart.
  await collection.updateOne({ _id: boardId }, {
    $set: { ...change, changedBy: by, changedAt: new Date(), leases: [] },
    $setOnInsert: "topics" in change ? { paused: true } : { topics: [] },
    $inc: { version: 1 },
  }, { upsert: true });
}

export async function wantedList() {
  return (await jobs<Run>()).find({ queueFor: course, "receipts.wanted": { $exists: true } },
    { projection: { receipts: 1 } }).toArray().then(rows => rows.flatMap(r => r.receipts.filter(s => s.wanted)));
}

export async function reserve(run: Run) {
  const collection = await jobs<Board>();
  for (let attempt = 0; attempt < 5; attempt++) {
    const queue = await board();
    assertRunning(queue);
    const items = await listItems(course);
    const lease = claim(queue, available(queue, items), run._id, run, Date.now());
    if (!lease) return null;
    const result = await collection.updateOne({ _id: boardId, version: queue.version, paused: false },
      { $set: { leases: queue.leases }, $inc: { version: 1 } });
    if (!result.matchedCount) continue;
    if (!run.topics.includes(lease.topicId)) run.topics.push(lease.topicId);
    const { taskId, topicId, ref } = lease;
    run.events.push({ at: new Date(), action: lease.work, taskId, topicId, ref });
    return { lease, items };
  }
  throw new ContentError(409, "The queue is busy. Call next_task again.");
}

export async function release(runId: string) {
  await (await jobs<Board>()).updateOne({ _id: boardId, "leases.runId": runId },
    { $pull: { leases: { runId } }, $inc: { version: 1 } });
}

export function issue(run: Run, data: Omit<Ticket, "checkId" | "expires">, now: number) {
  const checkId = randomUUID();
  run.tickets = run.tickets.filter(t => t.expires > now && t.taskId === data.taskId);
  run.tickets.push({ ...data, checkId, expires: now + LIMITS.checkMinutes * 60_000 });
  return checkId;
}

export function lookup(run: Run, kind: ItemKind, checkId: string, now: number) {
  const receipt = run.receipts.find(r => r.checkId === checkId && r.kind === kind);
  if (receipt) return receipt;
  const ticket = run.tickets.find(t => t.checkId === checkId && t.kind === kind && t.expires > now);
  if (!ticket) throw new ContentError(409, "That check is missing or expired. Check your work again.");
  return ticket;
}

export async function startRun() {
  const { paused } = await board();
  const runId = "run_" + randomUUID();
  await (await jobs<Run>()).insertOne({ _id: runId, queueFor: course, busyUntil: 0, stopped: false,
    topics: [], checks: 0, tokens: 0, micros: 0, tickets: [], receipts: [], events: [{ at: new Date(), action: "start_run" }] });
  return { runId, paused, limits: LIMITS, next: paused ? "Drafting is paused. Stop here." : "Call next_task with this runId." };
}

export function account(run: Usage, input: unknown, output: unknown, enforce = true) {
  const inputTokens = tokensOf(JSON.stringify(input).length);
  const outputTokens = tokensOf(JSON.stringify(output).length);
  run.tokens += inputTokens + outputTokens;
  const raw = process.env.COURSE_DRAFT_BUDGET?.trim();
  const rates = parseBudget(raw);
  if (raw && !rates) throw new ContentError(409, "Ask the owner to correct COURSE_DRAFT_BUDGET. Stop here.");
  if (rates) run.micros += priceOf({ inputTokens, outputTokens }, rates);
  if (!enforce) return;
  if (run.tokens >= LIMITS.tokens || (rates && run.micros >= rates.limitMicros)) {
    throw new ContentError(409, "This run reached its limit. Call stop_run.");
  }
}

// Serialise calls within one run, including concurrent submissions of one
// checkId. The lock outlasts the HTTP timeout but recovers after a crash.
export async function withRun<T extends { next: string }>(runId: string, action: string, args: unknown, fn: (run: Run) => Promise<T>) {
  const collection = await jobs<Run>();
  const busyUntil = Date.now() + 150_000;
  const run = await collection.findOneAndUpdate({ _id: runId, queueFor: course, busyUntil: { $lte: Date.now() } },
    { $set: { busyUntil } }, { returnDocument: "after" });
  if (!run) throw new ContentError(409, "Check the runId from start_run. If a call is in progress, wait and try again.");
  // A lost reply can be retried even after the run ended or the owner
  // paused the queue. Only an exact, already recorded receipt is read.
  const repeat = args && typeof args === "object" && "checkId" in args &&
    run.receipts.some(r => r.checkId === args.checkId && action === "submit_" + r.kind);
  const control = action === "run_status" || action === "stop_run" || repeat;
  try {
    if (!control) {
      if (run.stopped) throw new ContentError(409, "This run has stopped. End the session.");
      const queue = await board();
      assertRunning(queue);
      // Reviewer notes can contain a corrected answer. The checker gets
      // only the question, independent instructions and calculator.
      if ((action === "get_topic" || action === "get_examples") &&
        queue.leases.some(l => l.runId === runId && l.work === "check" && l.kind === "question" && l.until > Date.now())) {
        throw new ContentError(409, "Solve the current question blind. Call submit_blind_answer before requesting writing material.");
      }
      account(run, "", args);
    }
    const result = await fn(run);
    if (!control) {
      run.events.push({ at: new Date(), action });
      // The work is already done, so the next call is the one refused. A
      // picture's bytes are not text, so they are left out of the estimate.
      account(run, { ...result, png: undefined }, "", false);
    }
    return result;
  } finally {
    const result = await collection.replaceOne({ _id: runId, busyUntil }, { ...run, busyUntil: 0 });
    if (!result.matchedCount) throw new ContentError(409, "This call timed out. Check run_status.");
  }
}
