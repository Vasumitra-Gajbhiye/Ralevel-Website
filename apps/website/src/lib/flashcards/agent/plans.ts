// Plans: the syllabuses the agent works through on its routine. Owners and
// admins add and pause them on the Duet page.

import connectDB from "@/lib/mongodb";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardPlan from "@/models/flashcardPlan";
import FlashcardTask from "@/models/flashcardTask";
import type { OutlineStatus } from "@/models/flashcardOutline";
import mongoose from "mongoose";
import { z } from "zod";
import { FlashcardError } from "../errors";
import { listSubjects, type DeckActor } from "../service";
import { DUET_ACTOR } from "./actor";
import { findOutlineFor, outlineFields } from "./outlines";
import { releaseTasks } from "./runs";
import { requireSubject } from "./subjects";

/** No new topics while this many of the agent's decks wait for a person. */
export const MAX_DECKS_WAITING = 10;

export const planInputSchema = z.object({
  ...outlineFields,
  cardsPerPoint: z.number().int().min(1).max(5).default(2),
});
export const planUpdateSchema = z.object({ active: z.boolean() });
export const pauseSchema = z.object({ paused: z.boolean() });

export type PlanDoc = z.infer<typeof planInputSchema> & {
  _id: mongoose.Types.ObjectId;
  active: boolean;
};

export async function createPlan(
  input: z.infer<typeof planInputSchema>,
  actor: DeckActor,
): Promise<{ id: string }> {
  await requireSubject(input.subject);
  try {
    const doc = await FlashcardPlan.create({
      ...input,
      createdBy: { userId: actor.userId, name: actor.name },
    });
    return { id: String(doc._id) };
  } catch (error) {
    if ((error as { code?: number } | null)?.code !== 11000) throw error;
    throw new FlashcardError(409, "There's already a plan for this syllabus.");
  }
}

/** Pausing also ends the leases on its topics, so they're free when it resumes. */
export async function setPlanActive(id: string, active: boolean): Promise<void> {
  await connectDB();
  const found =
    mongoose.Types.ObjectId.isValid(id) &&
    (await FlashcardPlan.updateOne({ _id: id }, { $set: { active } })).matchedCount > 0;
  if (!found) throw new FlashcardError(404, "Plan not found");
  if (!active) await releaseTasks({ planId: id });
}

/** Oldest first, so one syllabus is finished before the next starts. */
export async function activePlans(): Promise<PlanDoc[]> {
  await connectDB();
  return FlashcardPlan.find({ active: true }).sort({ createdAt: 1, _id: 1 }).lean<PlanDoc[]>();
}

export async function findActivePlan(planId: string): Promise<PlanDoc | null> {
  return FlashcardPlan.findOne({ _id: planId, active: true }).lean<PlanDoc | null>();
}

/**
 * The agent's decks a person still has to deal with: in review, or finished
 * and never published. A half-written topic isn't waiting for anyone.
 */
export async function countDecksWaiting(): Promise<number> {
  await connectDB();
  const decks = await FlashcardDeck.find(
    {
      "createdBy.userId": DUET_ACTOR.userId,
      $or: [
        { status: "in_review" },
        { live: null, status: { $ne: "published" }, "duet.planId": { $exists: true } },
      ],
    },
    { status: 1, duet: 1 },
  ).lean<{ status: string; duet?: { planId: string; topicId: string } }[]>();
  const keys = decks.flatMap(({ status, duet }) =>
    status !== "in_review" && duet ? [writeKey(duet.planId, duet.topicId)] : [],
  );
  const finished = keys.length
    ? await FlashcardTask.countDocuments({ key: { $in: keys }, state: "done" })
    : 0;
  return decks.length - keys.length + finished;
}

export const writeKey = (planId: string, topicId: string) => `write:${planId}:${topicId}`;
export const outlineKey = (planId: string) => `outline:${planId}`;

export type PlanRow = {
  id: string;
  subjectName: string;
  board: string;
  level: string;
  code: string;
  cardsPerPoint: number;
  active: boolean;
  /** Null until the agent has submitted one. */
  outline: OutlineStatus | null;
  topicsDone: number;
  topicCount: number;
  cardsWritten: number;
  /** Why the agent couldn't submit the outline. */
  note: string;
};

export async function listPlans(): Promise<PlanRow[]> {
  const names = new Map((await listSubjects()).map(({ slug, name }) => [slug, name]));
  const [plans, cards] = await Promise.all([
    FlashcardPlan.find().sort({ createdAt: 1, _id: 1 }).lean<PlanDoc[]>(),
    FlashcardDeck.aggregate<{ _id: string; cards: number }>([
      { $match: { "duet.planId": { $exists: true } } },
      { $group: { _id: "$duet.planId", cards: { $sum: "$cardCount" } } },
    ]),
  ]);
  const written = new Map(cards.map((row) => [row._id, row.cards]));

  return Promise.all(
    plans.map(async (plan) => {
      const id = String(plan._id);
      const [outline, topicsDone, outlineTask] = await Promise.all([
        findOutlineFor(plan),
        FlashcardTask.countDocuments({ planId: id, kind: "write", state: "done" }),
        FlashcardTask.findOne({ key: outlineKey(id) }, { notes: 1 }).lean<{ notes: string } | null>(),
      ]);
      const waiting = !outline || outline.status === "changes_requested";
      return {
        id,
        subjectName: names.get(plan.subject) ?? plan.subject,
        board: plan.board,
        level: plan.level,
        code: plan.code,
        cardsPerPoint: plan.cardsPerPoint,
        active: plan.active,
        outline: outline?.status ?? null,
        topicsDone,
        topicCount: outline?.status === "approved" ? outline.topics.length : 0,
        cardsWritten: written.get(id) ?? 0,
        note: waiting ? (outlineTask?.notes ?? "") : "",
      };
    }),
  );
}
