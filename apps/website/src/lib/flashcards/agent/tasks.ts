// What a run on the routine does next, and writing cards for a plan.

import connectDB from "@/lib/mongodb";
import { deckInputSchema } from "@/lib/validation/flashcards";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardTask from "@/models/flashcardTask";
import mongoose from "mongoose";
import { z } from "zod";
import { FlashcardError } from "../errors";
import { countDecksInReview, createDeck } from "../service";
import { DUET_ACTOR } from "./actor";
import {
  cardsToCompare,
  checkCards,
  MAX_CARDS_PER_CALL,
  readCard,
  saveNewCards,
  type NewCard,
} from "./cards";
import { blindCheckTask, claimedCards } from "./checks";
import {
  afterSave,
  claimable,
  claimTask,
  closeTask,
  holdTask,
  releaseTask,
  type TaskDoc,
} from "./leases";
import {
  countOutlinesWaiting,
  findOutlineFor,
  submitOutline,
  type OutlineDoc,
  type OutlineInput,
  type OutlineTopic,
} from "./outlines";
import {
  activePlans,
  countDecksWaiting,
  findActivePlan,
  listPlans,
  MAX_DECKS_WAITING,
  outlineKey,
  writeKey,
  type PlanDoc,
} from "./plans";
import { questionOnly } from "./quality";
import {
  countOutline,
  findRun,
  getControl,
  haltMessage,
  LEASE_MINUTES,
  MAX_CARDS_PER_RUN,
  MAX_CHECKS_PER_RUN,
  MAX_OUTLINES_PER_RUN,
  releaseTasks,
  reserveCards,
  returnCards,
  type RunDoc,
} from "./runs";
import { finishRevision, reviseTask } from "./revise";
import { listHeldDecks, openDecks, settleDeck, trackDeck, type TrackedDeck } from "./submit";
import { findTopicDeck, topicProgress, type Settled, type TopicProgress } from "./topics";

const MAX_QUESTIONS_SHOWN = 300;
const MAX_NOTES_SHOWN = 5;

const isDuplicateKey = (error: unknown) => (error as { code?: number } | null)?.code === 11000;

/** Everything about a write task that has to be true before a card is saved. */
async function loadTopic(task: TaskDoc) {
  const plan = await findActivePlan(task.planId);
  if (!plan) {
    await releaseTasks({ planId: task.planId });
    throw new FlashcardError(409, "Nothing was saved. This plan was paused. Call next_task.");
  }
  const outline = await findOutlineFor(plan);
  const topic = outline?.topics.find(({ id }) => id === task.topicId);
  if (outline?.status !== "approved" || !topic) {
    throw new FlashcardError(409, "Nothing was saved. This topic has no approved outline. Call next_task.");
  }
  return { plan, outline, topic };
}

/* --------------------------------- next_task ------------------------------ */

const done = (reasons: string[]) => ({
  task: "done" as const,
  reasons,
  next: "There's nothing more for this run. Write a short report of what you wrote, checked, fixed and submitted, and end the run.",
});

export async function nextTask(runId: string) {
  const halted = await haltMessage(runId);
  if (halted) return done([halted]);

  const run = await findRun(runId);
  const cardsAllowed = MAX_CARDS_PER_RUN - run.cardsWritten;
  const plans = await activePlans();
  const outlines = new Map(
    await Promise.all(
      plans.map(async (plan) => [String(plan._id), await findOutlineFor(plan)] as const),
    ),
  );

  // Server work first, so a run that was cut off can't leave a finished deck behind.
  const decks = await settledDecks(new Set(outlines.keys()));

  // What the run already has comes before anything new.
  const held = await FlashcardTask.findOne({
    runId,
    state: "open",
    leaseUntil: { $gt: new Date() },
  })
    .sort({ updatedAt: -1 })
    .lean<TaskDoc | null>();
  const heldPlans = plans.filter((plan) => String(plan._id) === held?.planId);
  const heldDecks = decks.filter(({ deck }) => deck.id === held?.deckId);

  const task =
    (await claimedCards(runId)) ??
    (held?.kind === "outline" ? await outlineTask(runId, run, heldPlans, outlines) : null) ??
    (held?.kind === "revise" ? await reviseTask(runId, cardsAllowed, heldDecks) : null) ??
    (held?.kind === "write"
      ? await writeTask(runId, cardsAllowed, heldPlans, outlines, held.topicId)
      : null) ??
    (await reviseTask(runId, cardsAllowed, decks)) ??
    (await blindCheckTask(runId, run, decks)) ??
    (await writeTask(runId, cardsAllowed, plans, outlines)) ??
    (await outlineTask(runId, run, plans, outlines));
  if (task) return task;

  // Whatever it still holds is for the next run.
  await releaseTasks({ runId });
  return done(await whyDone(runId, run, plans, outlines, decks));
}

/** Decks to check or fix, after sending off the finished ones. Leaves out paused plans. */
async function settledDecks(activePlanIds: ReadonlySet<string>): Promise<TrackedDeck[]> {
  const decks: TrackedDeck[] = [];
  for (const tracked of await openDecks()) {
    const { submitted, changed } = await settleDeck(tracked);
    const { planId } = tracked.duet;
    if (submitted || (planId && !activePlanIds.has(planId))) continue;
    const current = changed ? await trackDeck(tracked.deck.id) : tracked;
    if (current) decks.push(current);
  }
  return decks;
}

type Outlines = Map<string, OutlineDoc | null>;

async function writeTask(
  runId: string,
  cardsAllowed: number,
  plans: PlanDoc[],
  outlines: Outlines,
  onlyTopicId?: string,
) {
  /** Hands the topic over, closes it if it's finished, or passes when it's taken or blocked. */
  const offer = async (plan: PlanDoc, outline: OutlineDoc, topic: OutlineTopic) => {
    const task = await claimTask(runId, {
      key: writeKey(String(plan._id), topic.id),
      kind: "write",
      planId: String(plan._id),
      topicId: topic.id,
    });
    if (!task) return null;
    const progress = await topicProgress(plan, topic, task);
    if (!progress.blocked && progress.cardsLeft > 0 && cardsAllowed > 0) {
      return describeTopic(plan, outline, topic, task, progress, cardsAllowed);
    }
    if (progress.cardsLeft === 0) {
      await closeTask(runId, task);
      if (progress.deck) await settleDeck(await trackDeck(progress.deck.id));
    } else await releaseTask(runId, task);
    return null;
  };

  const approved = plans.flatMap((plan) => {
    const outline = outlines.get(String(plan._id));
    return outline?.status === "approved" ? [{ plan, outline }] : [];
  });

  // Started topics: this run's own first, then the ones left longest.
  const started = await FlashcardTask.find({
    kind: "write",
    planId: { $in: approved.map(({ plan }) => String(plan._id)) },
    ...(onlyTopicId ? { topicId: onlyTopicId } : {}),
    ...claimable(runId),
  })
    .sort({ updatedAt: 1 })
    .lean<TaskDoc[]>();
  started.sort((a, b) => Number(b.runId === runId) - Number(a.runId === runId));
  for (const { planId, topicId } of started) {
    const { plan, outline } = approved.find(({ plan }) => String(plan._id) === planId)!;
    const topic = outline.topics.find(({ id }) => id === topicId);
    const offered = topic && (await offer(plan, outline, topic));
    if (offered) return offered;
  }

  if (onlyTopicId || cardsAllowed <= 0 || (await countDecksWaiting()) >= MAX_DECKS_WAITING) return null;
  const taken = new Set(await FlashcardTask.distinct("key", { kind: "write" }));
  for (const { plan, outline } of approved) {
    for (const topic of outline.topics) {
      if (taken.has(writeKey(String(plan._id), topic.id))) continue;
      const offered = await offer(plan, outline, topic);
      if (offered) return offered;
    }
  }
  return null;
}

async function describeTopic(
  plan: PlanDoc,
  outline: OutlineDoc,
  topic: OutlineTopic,
  task: TaskDoc,
  { deck, counts, cardsLeft, dropped }: TopicProgress,
  cardsAllowed: number,
) {
  const covered = new Set(task.covered.map(({ pointId }) => pointId));
  const skipped = new Set([...task.skipped.map(({ pointId }) => pointId), ...dropped.keys()]);
  const batch = Math.min(MAX_CARDS_PER_CALL, cardsLeft, cardsAllowed);
  const [questions, reviewerNotes] = await Promise.all([
    topicQuestions(plan, outline, topic, deck?.id ?? ""),
    recentNotes(plan.subject),
  ]);
  return {
    task: "write" as const,
    taskId: String(task._id),
    outlineId: String(outline._id),
    subject: plan.subject,
    board: plan.board,
    level: plan.level,
    topic: { id: topic.id, title: topic.title },
    deckId: deck?.id ?? null,
    points: topic.points.map((point) => ({
      ...point,
      cards: counts.get(point.id) ?? 0,
      ...(covered.has(point.id) ? { covered: true } : {}),
      ...(skipped.has(point.id) ? { skipped: true } : {}),
    })),
    cardsPerPoint: plan.cardsPerPoint,
    cardsLeftOnTopic: cardsLeft,
    writeNow: batch,
    existingQuestions: questions,
    reviewerNotes,
    next: `Write ${batch} ${batch === 1 ? "card" : "cards"} and send them with add_cards and this taskId, points with no cards first. If an existing card already tests a point, or a point has nothing worth asking, say so with finish_task. Then call next_task. The task is yours for ${LEASE_MINUTES} minutes after each call.`,
  };
}

/** Questions only, so writing doesn't use up a run's right to check the cards. */
async function topicQuestions(
  plan: PlanDoc,
  outline: OutlineDoc,
  topic: OutlineTopic,
  deckId: string,
) {
  const cards = await cardsToCompare({ id: deckId, subject: plan.subject, board: plan.board });
  const decks = new Map(cards.map((card) => [card.deckId, card]));
  const pointIds = new Set(topic.points.map(({ id }) => id));
  const title = topic.title.toLowerCase();
  const onTopic = new Set<string>();
  for (const { deckId: id, deckTitle, deckTopic } of decks.values()) {
    if (id === deckId || `${deckTitle}\n${deckTopic}`.toLowerCase().includes(title)) {
      onTopic.add(id);
    }
  }
  // Cards the agent wrote for these points into other decks.
  const records = await FlashcardCardRecord.find(
    { "writes.outlineId": String(outline._id) },
    { _id: 0, cardId: 1, writes: { $slice: -1 } },
  ).lean<{ cardId: string; writes: { points: string[] }[] }[]>();
  const tagged = new Set(
    records
      .filter(({ writes }) => writes[0]?.points.some((id) => pointIds.has(id)))
      .map(({ cardId }) => cardId),
  );

  const shown = new Map<string, { cardId: string; question: string }>();
  for (const { card, deckId: id } of cards) {
    if ((onTopic.has(id) || tagged.has(card.id)) && !shown.has(card.id)) {
      shown.set(card.id, { cardId: card.id, question: questionOnly(card).slice(0, 200) });
    }
  }
  return [...shown.values()].slice(0, MAX_QUESTIONS_SHOWN);
}

/** What reviewers asked for lately on the agent's decks, so it isn't repeated. */
async function recentNotes(subject: string): Promise<string[]> {
  const decks = await FlashcardDeck.find(
    { subject, "history.via": "mcp" },
    { history: 1 },
  ).lean<{ history: { type: string; note?: string; at: Date }[] }[]>();
  return decks
    .flatMap(({ history }) => history)
    .filter(({ type, note }) => type === "changes_requested" && note)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MAX_NOTES_SHOWN)
    .map(({ note }) => note!.slice(0, 500));
}

const needsOutline = (outline: OutlineDoc | null | undefined) =>
  !outline || outline.status === "changes_requested";

async function outlineTask(runId: string, run: RunDoc, plans: PlanDoc[], outlines: Outlines) {
  if (run.outlines >= MAX_OUTLINES_PER_RUN) return null;
  for (const plan of plans) {
    if (!needsOutline(outlines.get(String(plan._id)))) continue;
    const task = await claimTask(runId, {
      key: outlineKey(String(plan._id)),
      kind: "outline",
      planId: String(plan._id),
    });
    if (!task) continue;
    // Another run may have submitted it just before we took the task.
    const outline = await findOutlineFor(plan);
    if (!needsOutline(outline)) {
      await releaseTasks({ runId, planId: String(plan._id) });
      continue;
    }
    return {
      task: "outline" as const,
      taskId: String(task._id),
      subject: plan.subject,
      board: plan.board,
      level: plan.level,
      code: plan.code,
      sentBack: outline ? { outlineId: String(outline._id), note: outline.note } : null,
      next: "Read the official syllabus and send it with submit_outline, using this subject, board, level and code exactly. If you can't open it or the code doesn't exist, call finish_task with notes saying why. Then call next_task.",
    };
  }
  return null;
}

async function whyDone(
  runId: string,
  run: RunDoc,
  plans: PlanDoc[],
  outlines: Outlines,
  decks: TrackedDeck[],
) {
  const halted = await haltMessage(runId);
  if (halted) return [halted];
  const reasons: string[] = [];
  if (plans.length === 0) reasons.push("There are no active plans.");
  if (run.cardsChecked >= MAX_CHECKS_PER_RUN) {
    reasons.push(`This run has checked its ${MAX_CHECKS_PER_RUN} cards.`);
  }
  const open = decks.flatMap(({ cards }) => cards).filter(({ held }) => !held);
  if (open.some(({ state }) => state === "unchecked" || state === "failed")) {
    reasons.push("Some cards are waiting for a different run to check or fix them.");
  }
  if (run.cardsWritten >= MAX_CARDS_PER_RUN) {
    reasons.push(`This run has written its ${MAX_CARDS_PER_RUN} cards.`);
  }
  if (run.outlines >= MAX_OUTLINES_PER_RUN) reasons.push("This run has done its one outline.");
  if ((await countDecksWaiting()) >= MAX_DECKS_WAITING) {
    reasons.push(`${MAX_DECKS_WAITING} or more Duet decks are waiting for a person, so no new topics start.`);
  }
  if ([...outlines.values()].some((outline) => outline?.status === "pending")) {
    reasons.push("An outline is waiting for approval at /admin/flashcards/duet.");
  }
  return reasons.length
    ? reasons
    : ["Every topic is finished, in review, or being written by another run."];
}

/* ---------------------------------- Writing ------------------------------- */

/** Two calls at once both try; the unique index lets one deck through. */
async function ensureTopicDeck(plan: PlanDoc, topic: OutlineTopic): Promise<string> {
  const planId = String(plan._id);
  try {
    const { id } = await createDeck(
      deckInputSchema.parse({
        subject: plan.subject,
        board: plan.board,
        level: plan.level,
        topic: topic.title,
        title: topic.title,
        source: "ai",
      }),
      DUET_ACTOR,
      { planId, topicId: topic.id },
    );
    return id;
  } catch (error) {
    const deck = isDuplicateKey(error) ? await findTopicDeck(planId, topic.id) : null;
    if (deck) return deck.id;
    throw error;
  }
}

export async function addCardsForTask(input: { runId: string; taskId: string; cards: NewCard[] }) {
  const { runId } = input;
  const task = await holdTask(runId, input.taskId, "write");
  const { plan, outline, topic } = await loadTopic(task);
  const before = await topicProgress(plan, topic, task);
  if (before.blocked) {
    throw new FlashcardError(
      409,
      "Nothing was saved. This topic's deck is in review or was moved. Call next_task.",
    );
  }
  if (input.cards.length > before.cardsLeft) {
    throw new FlashcardError(
      409,
      before.cardsLeft
        ? `Nothing was saved. This topic needs ${before.cardsLeft} more, so send ${before.cardsLeft} at most.`
        : "Nothing was saved. This topic has all its cards. Call next_task.",
    );
  }

  const cards = input.cards.map(readCard);
  const warnings = await checkCards(
    cards,
    new Set(topic.points.map(({ id }) => id)),
    await cardsToCompare({ id: before.deck?.id ?? "", subject: plan.subject, board: plan.board }),
    `the topic ${topic.title}`,
  );

  await reserveCards(runId, cards.length);
  let result: Awaited<ReturnType<typeof saveNewCards>>;
  try {
    const deckId = before.deck?.id ?? (await ensureTopicDeck(plan, topic));
    result = await saveNewCards(deckId, { runId, outlineId: String(outline._id) }, cards, warnings);
  } catch (error) {
    // Only when we know nothing was saved, as in saveNewCards.
    if (error instanceof FlashcardError) await returnCards(runId, cards.length);
    throw error;
  }

  const { cardsLeft, missing } = await topicProgress(plan, topic, task);
  return {
    ...result,
    cardsLeftOnTopic: cardsLeft,
    pointsWithoutCards: missing,
    next: await afterSave(
      runId,
      task.planId,
      "Read any warnings and replace cards that repeat something. Then call next_task.",
    ),
  };
}

/* -------------------------------- finish_task ----------------------------- */

const pointId = z.string().trim().min(1).max(40);
export const finishInput = {
  covered: z
    .array(
      z.object({
        pointId,
        cardId: z.string().min(1).max(64).describe("The existing card that tests the point."),
      }),
    )
    .max(500)
    .default([])
    .describe("Points an existing card already tests, so they need no more."),
  skipped: z
    .array(
      z.object({
        pointId,
        reason: z.string().trim().min(1, "Say why the point is skipped").max(500),
      }),
    )
    .max(500)
    .default([])
    .describe("Points with nothing more worth asking, and why. A person reads this."),
  notes: z
    .string()
    .trim()
    .max(2000)
    .default("")
    .describe(
      "Anything a person should know, such as why an outline couldn't be made. After a reviewer's request, what you changed.",
    ),
  dropCards: z
    .array(z.object({ cardId: z.string().min(1).max(64), version: z.string().min(1).max(64) }))
    .max(MAX_CARDS_PER_CALL)
    .default([])
    .describe(
      "Only for a revise task: cards to take out. They must be ones you made that students have never seen.",
    ),
};
type FinishInput = z.infer<z.ZodObject<typeof finishInput>>;

/** Adds the new entries, replacing earlier ones for the same points. */
const settle = <T extends { pointId: string }>(old: T[], added: T[], replaced: Set<string>): T[] => [
  ...old.filter((entry) => !replaced.has(entry.pointId)),
  ...added,
];

export async function finishTask({
  runId,
  taskId,
  covered,
  skipped,
  notes,
  dropCards = [],
}: Omit<FinishInput, "dropCards"> & Partial<Pick<FinishInput, "dropCards">> & { runId: string; taskId: string }) {
  // The last batch can close a topic before this call, or the call can repeat.
  if (mongoose.Types.ObjectId.isValid(taskId)) {
    const closed = await FlashcardTask.exists({ _id: taskId, runId, state: "done" });
    if (closed) return { finished: true, next: "Call next_task." };
  }
  const task = await holdTask(runId, taskId);

  if (task.kind === "revise") return finishRevision(runId, taskId, { notes, dropCards });
  if (dropCards.length) {
    throw new FlashcardError(400, "Nothing was saved. Cards can only be dropped in a revise task.");
  }

  if (task.kind === "outline") {
    // Given up on for this run; another will try, and the plan shows the notes.
    await FlashcardTask.updateOne(
      { _id: task._id, runId },
      { $set: { leaseUntil: new Date(), ...(notes ? { notes } : {}) } },
    );
    await countOutline(runId);
    return { finished: true, next: "Call next_task." };
  }

  const { plan, topic } = await loadTopic(task);
  const ids = [...covered, ...skipped].map((entry) => entry.pointId);
  const named = new Set(ids);
  if (named.size !== ids.length) {
    throw new FlashcardError(400, "Nothing was saved. A point is listed twice. Send each one once.");
  }
  const unknown = ids.filter((id) => !topic.points.some((point) => point.id === id));
  if (unknown.length) {
    throw new FlashcardError(400, `Nothing was saved. Not in this topic: ${unknown.join(", ")}.`);
  }
  if (covered.length) {
    const cards = await cardsToCompare({ id: "", subject: plan.subject, board: plan.board });
    const known = new Set(cards.map(({ card }) => card.id));
    const missing = covered.filter(({ cardId }) => !known.has(cardId));
    if (missing.length) {
      throw new FlashcardError(
        400,
        `Nothing was saved. No ${plan.board} ${plan.subject} card has these ids: ${missing.map(({ cardId }) => cardId).join(", ")}. Use a cardId from existingQuestions.`,
      );
    }
  }

  const settled: Settled = {
    covered: settle(task.covered, covered, named),
    skipped: settle(task.skipped, skipped, named),
  };
  const { matchedCount } = await FlashcardTask.updateOne(
    { _id: task._id, runId, state: "open" },
    { $set: { ...settled, ...(notes ? { notes } : {}) } },
  );
  if (matchedCount === 0) {
    throw new FlashcardError(409, "Nothing was saved. Another run has taken this task over. Call next_task.");
  }
  const { cardsLeft, missing, deck } = await topicProgress(plan, topic, settled);
  if (cardsLeft === 0) {
    await closeTask(runId, task);
    if (deck) await settleDeck(await trackDeck(deck.id));
  }
  return {
    finished: cardsLeft === 0,
    cardsLeftOnTopic: cardsLeft,
    pointsWithoutCards: missing,
    next: await afterSave(
      runId,
      task.planId,
      cardsLeft === 0
        ? "Call next_task."
        : "The topic isn't finished yet. Call next_task to carry on with it.",
    ),
  };
}

/* ---------------------------- Outlines and status ------------------------- */

/** Submitting an outline this run was given counts towards its limit and frees the task. */
export async function submitOutlineForAgent(runId: string, input: OutlineInput) {
  const result = await submitOutline(runId, input);
  const { subject, board, level, code } = input;
  const plan = (await activePlans()).find(
    (p) => p.subject === subject && p.board === board && p.level === level && p.code === code,
  );
  if (plan) {
    const { matchedCount } = await FlashcardTask.updateOne(
      { key: outlineKey(String(plan._id)), runId, leaseUntil: { $gt: new Date() } },
      { $set: { leaseUntil: new Date(), notes: "" } },
    );
    if (matchedCount > 0) await countOutline(runId);
  }
  return result;
}

export async function queueStatus() {
  await connectDB();
  const [control, decksInReview, outlinesWaitingForApproval] = await Promise.all([
    getControl(),
    countDecksInReview(),
    countOutlinesWaiting(),
  ]);
  return {
    paused: control.paused,
    ...(control.paused ? { pausedBecause: control.reason } : {}),
    decksInReview,
    outlinesWaitingForApproval,
  };
}

export async function runStatus(runId: string) {
  const [run, queue, duetDecksWaiting, plans, held] = await Promise.all([
    findRun(runId),
    queueStatus(),
    countDecksWaiting(),
    listPlans(),
    listHeldDecks(),
  ]);
  return {
    ...queue,
    duetDecksWaiting,
    newTopicsStopAt: MAX_DECKS_WAITING,
    decksHeldForAPerson: held.map(({ title, reason }) => ({ title, reason })),
    thisRun: {
      cardsWrittenForPlans: run.cardsWritten,
      cardsLeft: Math.max(0, MAX_CARDS_PER_RUN - run.cardsWritten),
      cardsChecked: run.cardsChecked,
      checksLeft: Math.max(0, MAX_CHECKS_PER_RUN - run.cardsChecked),
      outlinesSubmitted: run.outlines,
      outlinesLeft: Math.max(0, MAX_OUTLINES_PER_RUN - run.outlines),
    },
    plans: plans.map(({ id: _id, ...plan }) => plan),
  };
}
