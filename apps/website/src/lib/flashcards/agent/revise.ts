// Fixing cards: what a reviewer asked for, and cards that failed a check.

import FlashcardDiagram from "@/models/flashcardDiagram";
import FlashcardTask from "@/models/flashcardTask";
import { FlashcardError } from "../errors";
import { imagePaths } from "../text";
import type { Card } from "../types";
import { DUET_ACTOR } from "./actor";
import {
  addCardsForAgent,
  MAX_CARDS_PER_CALL,
  updateCardsForAgent,
  type EditedCard,
  type NewCard,
} from "./cards";
import { getDeckForAgent } from "./decks";
import { afterSave, claimTask, closeTask, holdTask, releaseTask, type TaskDoc } from "./leases";
import { findOutlineFor } from "./outlines";
import { findActivePlan } from "./plans";
import { cardPoints, failureNote, writeBehind } from "./records";
import { markDeckSeen, releaseTasks, reserveCards, returnCards } from "./runs";
import {
  maybeSubmit,
  removeCards,
  requestedAt,
  reviseKey,
  trackDeck,
  type TrackedCard,
  type TrackedDeck,
} from "./submit";

/** Enough to redraw most diagrams without flooding the task. */
const MAX_SVG_CHARS = 60_000;

const fixKey = (deckId: string) => `fix:${deckId}`;
const isFix = (task: TaskDoc) => task.key === fixKey(task.deckId);

/** Failed cards the agent may fix. A person's edits are left to people. */
const fixable = (cards: TrackedCard[]) => cards.filter(({ state, held }) => state === "failed" && !held);

/** The outline its cards were written for, for update_cards. */
async function outlineOf({ cards, duet }: TrackedDeck): Promise<string | null> {
  for (const { record } of cards) {
    const write = record?.writes.at(-1);
    if (write) return write.outlineId;
  }
  const plan = duet.planId ? await findActivePlan(duet.planId) : null;
  const outline = plan && (await findOutlineFor(plan));
  return outline ? String(outline._id) : null;
}

/** The drawings behind the cards' diagrams, so they can be corrected. */
async function diagramSources(cards: Card[]) {
  const paths = [
    ...new Set(
      cards.flatMap((card) =>
        imagePaths(
          (card.type === "basic"
            ? [card.question, card.answer, card.hint, card.explanation]
            : [card.text, card.explanation]
          ).join("\n"),
        ),
      ),
    ),
  ];
  if (paths.length === 0) return [];
  const docs = await FlashcardDiagram.find({ path: { $in: paths } }, { _id: 0, path: 1, svg: 1 }).lean<
    { path: string; svg: string }[]
  >();
  let left = MAX_SVG_CHARS;
  return docs.filter(({ svg }) => (left -= svg.length) >= 0);
}

/* ------------------------------- Handing out ------------------------------ */

export async function reviseTask(
  runId: string,
  cardsAllowed: number,
  decks: TrackedDeck[],
) {
  if (cardsAllowed <= 0) return null;

  for (const tracked of decks) {
    const key = reviseKey(tracked.deck);
    if (!key) continue;
    const { planId } = tracked.duet;
    const task = await claimTask(runId, { key, kind: "revise", planId, deckId: tracked.deck.id });
    if (task) return describeRequest(runId, task, tracked, cardsAllowed);
  }

  for (const tracked of decks) {
    // Someone other than the checker fixes it, so one mistake isn't made twice.
    const failed = fixable(tracked.cards).filter(({ record }) => record!.check!.runId !== runId);
    if (failed.length === 0) continue;
    const { deck, duet } = tracked;
    const task = await claimTask(runId, {
      key: fixKey(deck.id),
      kind: "revise",
      planId: duet.planId,
      deckId: deck.id,
    });
    if (task) return describeFixes(runId, task, tracked, failed, cardsAllowed);
  }
  return null;
}

async function describeRequest(runId: string, task: TaskDoc, tracked: TrackedDeck, cardsAllowed: number) {
  const { deck } = tracked;
  const since = requestedAt(deck.history);
  // Marks the deck as seen, so this run can't check it.
  const { cards, page, totalPages, ...details } = await getDeckForAgent(runId, deck.id);
  const known = new Map(tracked.cards.map((entry) => [entry.card.id, entry]));
  return {
    task: "revise" as const,
    reason: "changes_requested" as const,
    taskId: String(task._id),
    ...details,
    outlineId: await outlineOf(tracked),
    page,
    totalPages,
    cards: cards.map((card) => {
      const entry = known.get(card.cardId);
      const write = entry?.record && writeBehind(entry.record, card.version);
      return { ...card, ...(write && write.at > since ? { changedSinceRequest: true } : {}) };
    }),
    diagramSources: await diagramSources(deck.cards),
    cardsAllowed,
    next: "Do what reviewNote asks, and nothing else. Change cards with update_cards, sending this taskId, deckId and outlineId, and add any it asks for with add_cards and the same three. Cards marked changedSinceRequest were already dealt with. Then call finish_task with notes telling the reviewer what you changed, and dropCards for any they want removed.",
  };
}

async function describeFixes(
  runId: string,
  task: TaskDoc,
  tracked: TrackedDeck,
  failed: TrackedCard[],
  cardsAllowed: number,
) {
  const { deck } = tracked;
  const batch = failed.slice(0, Math.min(MAX_CARDS_PER_CALL, cardsAllowed));
  await markDeckSeen(runId, deck.id);
  return {
    task: "revise" as const,
    reason: "failed_check" as const,
    taskId: String(task._id),
    deckId: deck.id,
    outlineId: batch[0].record!.writes.at(-1)!.outlineId,
    subject: deck.subject,
    board: deck.board,
    level: deck.level,
    topic: deck.topic,
    cards: batch.map(({ card: { id, ...card }, version, record }) => ({
      cardId: id,
      version,
      ...card,
      points: cardPoints(record, version),
      problem: failureNote(record),
    })),
    diagramSources: await diagramSources(batch.map(({ card }) => card)),
    next: "Fix what each problem describes and send the cards with update_cards, with this taskId, deckId and outlineId. If the checker is wrong, make the card clearer so nobody could read it that way. Drop a card that can't be fixed with finish_task. Then call finish_task.",
  };
}

/* --------------------------------- Working -------------------------------- */

/** The run's revise task, if it can still be worked on. */
async function holdRevision(runId: string, taskId: string, deckId?: string): Promise<TaskDoc> {
  const task = await holdTask(runId, taskId, "revise");
  if (deckId && task.deckId !== deckId) {
    throw new FlashcardError(400, "Nothing was saved. That task is for another deck.");
  }
  if (task.planId && !(await findActivePlan(task.planId))) {
    await releaseTasks({ planId: task.planId });
    throw new FlashcardError(409, "Nothing was saved. This plan was paused. Call next_task.");
  }
  return task;
}

/** Counts the cards towards the run's limit, and gives them back if nothing was saved. */
async function counted<T extends object>(
  { runId, planId }: { runId: string; planId: string },
  count: number,
  save: () => Promise<T>,
) {
  await reserveCards(runId, count);
  try {
    const result = await save();
    return {
      ...result,
      next: await afterSave(runId, planId, "Carry on with the task, then call finish_task."),
    };
  } catch (error) {
    if (error instanceof FlashcardError) await returnCards(runId, count);
    throw error;
  }
}

type Write<T> = { runId: string; taskId: string; deckId: string; outlineId: string; cards: T[] };

export async function updateCardsForTask({ taskId, ...input }: Write<EditedCard>) {
  const task = await holdRevision(input.runId, taskId, input.deckId);
  if (isFix(task)) {
    const allowed = new Set(fixable((await trackDeck(task.deckId))?.cards ?? []).map(({ card }) => card.id));
    const others = input.cards.filter(({ cardId }) => !allowed.has(cardId));
    if (others.length) {
      throw new FlashcardError(
        409,
        `Nothing was saved. Only the failed cards can be changed in this task, so leave out: ${others.map(({ cardId }) => cardId).join(", ")}.`,
      );
    }
  }
  return counted({ ...input, planId: task.planId }, input.cards.length, () => updateCardsForAgent(input));
}

export async function addCardsForRevision({ taskId, ...input }: Write<NewCard>) {
  const task = await holdRevision(input.runId, taskId, input.deckId);
  if (isFix(task)) {
    throw new FlashcardError(409, "Nothing was saved. This task is only for fixing cards, not adding them.");
  }
  return counted({ ...input, planId: task.planId }, input.cards.length, () => addCardsForAgent(input));
}

export async function finishRevision(
  runId: string,
  taskId: string,
  { notes, dropCards }: { notes: string; dropCards: { cardId: string; version: string }[] },
) {
  const task = await holdRevision(runId, taskId);
  const tracked = await trackDeck(task.deckId);
  if (!tracked) {
    await closeTask(runId, task);
    return { finished: true, next: "The deck was deleted. Call next_task." };
  }
  if (!isFix(task) && !notes) {
    throw new FlashcardError(400, "Nothing was saved. Add notes telling the reviewer what you changed.");
  }

  const { deck, cards } = tracked;
  const live = new Set(deck.live?.cards.map(({ id }) => id));
  const drops = dropCards.flatMap(({ cardId, version }) => {
    const entry = cards.find(({ card }) => card.id === cardId);
    // Already gone: this call is a repeat.
    if (!entry) return [];
    const wrong = !entry.record?.created
      ? "you didn't make it"
      : live.has(cardId) || (deck.everLive && !deck.live)
        ? "students have seen it"
        : isFix(task) && !fixable([entry]).length
          ? "it isn't one of the failed cards"
          : entry.version !== version
            ? "it has changed, so read the deck again"
            : "";
    if (wrong) {
      throw new FlashcardError(409, `Nothing was saved. Card ${cardId} can't be dropped: ${wrong}.`);
    }
    return [{ card: entry.card, version, reason: notes || failureNote(entry.record) }];
  });

  if (isFix(task) && drops.length === 0) {
    const left = fixable(cards).filter(({ record }) => record!.check!.runId !== runId);
    const worked = cards.some(({ record }) => record?.writes.some((write) => write.runId === runId));
    if (left.length && !worked) {
      throw new FlashcardError(
        409,
        `Not finished yet. Fix or drop these first: ${left.map(({ card }) => card.id).join(", ")}.`,
      );
    }
  }

  if (drops.length) {
    const what = `Removed ${drops.length} ${drops.length === 1 ? "card" : "cards"}. ${notes}`.trim();
    if (!(await removeCards(deck, drops, what))) {
      throw new FlashcardError(409, "Nothing was saved. The deck changed just now. Call next_task.");
    }
  }
  if (isFix(task)) {
    // The key is used again for later failures, so it's freed rather than closed.
    await releaseTask(runId, task);
  } else {
    await FlashcardTask.updateOne({ _id: task._id, runId }, { $set: { notes } });
    await closeTask(runId, task);
  }
  const submitted = await maybeSubmit(deck.id);
  return {
    finished: true,
    ...(submitted ? { deckSubmitted: true } : {}),
    next: await afterSave(
      runId,
      task.planId,
      submitted ? "Call next_task." : "Changed cards wait for another run to check them. Call next_task.",
    ),
  };
}
