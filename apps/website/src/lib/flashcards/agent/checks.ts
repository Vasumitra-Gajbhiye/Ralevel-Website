// Blind checks. A run sees only the question, locks in its own answer, then
// sees the stored one and gives a verdict. Cards are claimed one by one, and
// everything is tied to the version that was shown.

import connectDB from "@/lib/mongodb";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import { z } from "zod";
import { parseCloze } from "../cloze";
import { FlashcardError } from "../errors";
import { imagePaths } from "../text";
import type { AdminDeck, Card } from "../types";
import { MAX_CARDS_PER_CALL } from "./cards";
import { diagramPreview } from "./diagrams";
import { afterSave, mayKeep } from "./leases";
import { findOutline } from "./outlines";
import { MAX_FAILURES, writeBehind, type CardRecord, type Verdict } from "./records";
import {
  claimEnd,
  countChecks,
  decksSeenBy,
  MAX_CHECKS_PER_RUN,
  type RunDoc,
} from "./runs";
import { maybeSubmit, trackDeck, type TrackedCard, type TrackedDeck } from "./submit";

/* ---------------------------------- Input --------------------------------- */

const cardId = z.string().min(1).max(64).describe("cardId from the blind_check task.");

export const blindAnswersInput = z
  .array(
    z.object({
      cardId,
      answer: z
        .string()
        .trim()
        .min(1, "Write your own answer")
        .max(4000)
        .describe("Your own answer, from the question alone. For blanks, what goes in each one, in order."),
    }),
  )
  .min(1)
  .max(MAX_CARDS_PER_CALL);

const verdict = (fails: string) =>
  z
    .object({
      passed: z.boolean(),
      note: z
        .string()
        .trim()
        .max(1000)
        .default("")
        .describe("What's wrong and how to fix it. Needed when it fails."),
    })
    .refine(({ passed, note }) => passed || note, {
      message: "Say what's wrong, so another run can fix it",
      path: ["note"],
    })
    .describe(`Fails when ${fails}.`);

export const blindChecksInput = z
  .array(
    z.object({
      cardId,
      answer: verdict("your answer and the stored one disagree, or the stored one is wrong"),
      single_answer: verdict("another answer can be defended"),
      syllabus: verdict("it needs content outside the named syllabus points"),
      wording: verdict("the question is unclear, gives the answer away or tests more than one idea"),
      diagram: verdict("it's wrong, unreadable, unnecessary or gives the answer away")
        .optional()
        .describe("Needed for a card with a diagram. Leave it out otherwise."),
    }),
  )
  .min(1)
  .max(MAX_CARDS_PER_CALL);

/* ---------------------------------- Cards --------------------------------- */

/** What the student is asked: blanks hidden, with any hint they'd be shown. */
function blindQuestion(card: Card): string {
  if (card.type === "basic") return card.question;
  return parseCloze(card.text)
    .map((part) => (part.kind === "text" ? part.value : part.hint ? `____ (${part.hint})` : "____"))
    .join("");
}

/** Everything else on the card. */
function storedAnswer(card: Card) {
  return card.type === "basic"
    ? { answer: card.answer, hint: card.hint, explanation: card.explanation }
    : {
        blanks: parseCloze(card.text).flatMap((part) => (part.kind === "blank" ? [part.answer] : [])),
        text: card.text,
        explanation: card.explanation,
      };
}

const frontImages = (card: Card) => imagePaths(blindQuestion(card));
const allImages = (card: Card) => [
  ...new Set(
    (card.type === "basic"
      ? [card.question, card.answer, card.hint, card.explanation]
      : [card.text, card.explanation]
    ).flatMap(imagePaths),
  ),
];

/** Pictures sent next to a result, each with a line saying what it belongs to. */
export type Picture = { label: string; png: Buffer };

async function pictures(card: Card, number: number, paths: string[]): Promise<Picture[]> {
  return Promise.all(
    paths.map(async (path) => ({ label: `Diagram for card ${number}:`, png: await diagramPreview(path) })),
  );
}

const release = (deckId: string, cardId: string, runId: string) =>
  FlashcardCardRecord.updateOne(
    { deckId, cardId, "claim.runId": runId },
    { $unset: { claim: "", answer: "" } },
  );

/** Its answer to the version that's there now. */
const ownAnswer = ({ record, version }: TrackedCard, runId: string) =>
  record?.answer?.runId === runId && record.answer.hash === version ? record.answer : undefined;

/* ------------------------------- Handing out ------------------------------ */

const blindTask = (runId: string, { deck }: TrackedDeck, cards: TrackedCard[], shown: Picture[]) => ({
  task: "blind_check" as const,
  deckId: deck.id,
  subject: deck.subjectName,
  board: deck.board,
  level: deck.level,
  topic: deck.topic,
  cards: cards.map(({ card }, index) => ({
    number: index + 1,
    cardId: card.id,
    type: card.type,
    question: blindQuestion(card),
  })),
  pictures: shown,
  next: "Answer every card from the question alone and send your answers with submit_blind_answers. Don't open this deck or look the cards up. You'll then see the stored answers.",
});

/** Cards this run is in the middle of checking, so nothing is left half done. */
export async function claimedCards(runId: string) {
  await connectDB();
  const mine = { "claim.runId": runId, "claim.until": { $gt: new Date() } };
  const records = await FlashcardCardRecord.find(mine, { deckId: 1, cardId: 1 }).lean<
    { deckId: string; cardId: string }[]
  >();
  if (records.length === 0) return null;
  const { deckId } = records[0];
  const ids = new Set(records.filter((r) => r.deckId === deckId).map((r) => r.cardId));

  const tracked = await trackDeck(deckId);
  if (!tracked) {
    await FlashcardCardRecord.updateMany(mine, { $unset: { claim: "", answer: "" } });
    return null;
  }
  const seen = (await decksSeenBy(runId)).has(deckId);
  const cards: TrackedCard[] = [];
  for (const id of ids) {
    const found = tracked.cards.find(({ card }) => card.id === id);
    const usable =
      found?.record?.claim?.hash === found?.version && (found && ownAnswer(found, runId) ? true : !seen);
    if (found && usable) cards.push(found);
    else await release(deckId, id, runId);
  }

  const unanswered = cards.filter((card) => !ownAnswer(card, runId));
  if (unanswered.length) {
    const shown = await Promise.all(
      unanswered.map(({ card }, i) => pictures(card, i + 1, frontImages(card))),
    );
    return blindTask(runId, tracked, unanswered, shown.flat());
  }
  if (cards.length) return { task: "blind_check" as const, ...(await reveal(tracked.deck, cards, runId)) };
  return null;
}

/** Claims up to 10 cards from one deck, the ones waiting longest first. */
export async function blindCheckTask(runId: string, run: RunDoc, decks: TrackedDeck[]) {
  const limit = Math.min(MAX_CARDS_PER_CALL, MAX_CHECKS_PER_RUN - run.cardsChecked);
  if (limit <= 0) return null;
  const seen = await decksSeenBy(runId);
  const writtenAt = ({ record }: TrackedCard) => record!.writes.at(-1)!.at.getTime();

  const queues = decks
    .filter(({ deck }) => !seen.has(deck.id))
    .map((tracked) => ({
      tracked,
      cards: tracked.cards
        .filter(
          ({ state, record }) =>
            state === "unchecked" &&
            !record!.readers?.includes(runId) &&
            !record!.writes.some((write) => write.runId === runId),
        )
        .sort((a, b) => writtenAt(a) - writtenAt(b)),
    }))
    .filter(({ cards }) => cards.length)
    .sort((a, b) => writtenAt(a.cards[0]) - writtenAt(b.cards[0]));

  for (const { tracked, cards } of queues) {
    const { deck, duet } = tracked;
    const claimed: TrackedCard[] = [];
    const shown: Picture[] = [];
    for (const entry of cards) {
      if (claimed.length >= limit) break;
      const { card, version } = entry;
      const now = new Date();
      const { matchedCount } = await FlashcardCardRecord.updateOne(
        {
          deckId: deck.id,
          cardId: card.id,
          "writes.runId": { $ne: runId },
          readers: { $ne: runId },
          $or: [{ claim: null }, { "claim.until": { $lte: now } }],
        },
        {
          $set: { claim: { runId, hash: version, until: claimEnd(now) } },
          $unset: { answer: "" },
        },
      );
      if (matchedCount === 0) continue;
      try {
        shown.push(...(await pictures(card, claimed.length + 1, frontImages(card))));
        claimed.push(entry);
      } catch (error) {
        // Without its picture nobody can answer it. A later run tries again.
        console.error("[flashcards-mcp] a card's picture couldn't be loaded:", error);
        await release(deck.id, card.id, runId);
      }
    }
    if (claimed.length === 0) continue;
    if (!(await mayKeep(runId, duet.planId ?? ""))) return null;
    return blindTask(runId, tracked, claimed, shown);
  }
  return null;
}

/* -------------------------------- Answering ------------------------------- */

/** Syllabus points by id, from the outline the card was written for. */
async function pointTexts(records: CardRecord[]): Promise<Map<string, string>> {
  const ids = new Set(records.map((record) => record.writes.at(-1)!.outlineId));
  const texts = new Map<string, string>();
  for (const id of ids) {
    const outline = await findOutline(id).catch(() => null);
    for (const topic of outline?.topics ?? []) {
      for (const point of topic.points) texts.set(`${id} ${point.id}`, point.text);
    }
  }
  return texts;
}

async function reveal(deck: AdminDeck, cards: TrackedCard[], runId: string) {
  const texts = await pointTexts(cards.map(({ record }) => record!));
  const shown: Picture[] = [];
  const revealed = [];
  for (const [index, { card, record, version }] of cards.entries()) {
    const { outlineId, points } = writeBehind(record!, version) ?? record!.writes.at(-1)!;
    const extra = allImages(card).filter((path) => !frontImages(card).includes(path));
    try {
      shown.push(...(await pictures(card, index + 1, extra)));
    } catch (error) {
      console.error("[flashcards-mcp] a card's picture couldn't be loaded:", error);
    }
    revealed.push({
      number: index + 1,
      cardId: card.id,
      question: blindQuestion(card),
      yourAnswer: record!.answer?.runId === runId ? record!.answer.text : "",
      stored: storedAnswer(card),
      syllabusPoints: points.map((id) => ({ id, text: texts.get(`${outlineId} ${id}`) ?? "" })),
      hasDiagram: allImages(card).length > 0,
    });
  }
  return {
    deckId: deck.id,
    answered: revealed,
    pictures: shown,
    next: "Judge each card strictly and send record_blind_checks. Compare meaning, not exact words. Your answers are locked in.",
  };
}

const repeated = (ids: string[]) => new Set(ids).size !== ids.length;
const refuseRepeats = (ids: string[]) => {
  if (repeated(ids)) {
    throw new FlashcardError(400, "Nothing was saved. A card is listed twice. Send each one once.");
  }
};

const NOT_YOURS = "this run isn't checking it now. Another run may have taken it over.";
const CHANGED = "it changed since you were shown it, so it will be checked again later.";

export async function submitBlindAnswers({
  runId,
  deckId,
  answers,
}: {
  runId: string;
  deckId: string;
  answers: z.infer<typeof blindAnswersInput>;
}) {
  refuseRepeats(answers.map((answer) => answer.cardId));
  const tracked = await trackDeck(deckId);
  if (!tracked) throw new FlashcardError(404, "Deck not found");
  const seen = (await decksSeenBy(runId)).has(deckId);

  const notSaved: { cardId: string; reason: string }[] = [];
  const locked: string[] = [];
  let added = 0;
  for (const { cardId, answer } of answers) {
    const entry = tracked.cards.find(({ card }) => card.id === cardId);
    const skip = (reason: string) => notSaved.push({ cardId, reason });
    if (entry?.record?.claim?.runId !== runId) {
      skip(NOT_YOURS);
    } else if (entry.record.claim.hash !== entry.version) {
      await release(deckId, cardId, runId);
      skip(CHANGED);
    } else if (ownAnswer(entry, runId)) {
      // A repeated call. The first answer stands, and is shown again below.
      locked.push(cardId);
    } else if (seen) {
      await release(deckId, cardId, runId);
      skip("this run has read the deck's answers, so it can't check it.");
    } else {
      const at = new Date();
      const { matchedCount } = await FlashcardCardRecord.updateOne(
        { deckId, cardId, "claim.runId": runId, "claim.hash": entry.version, answer: null },
        {
          $set: {
            answer: { runId, hash: entry.version, text: answer, at },
            "claim.until": claimEnd(at),
          },
          // From now on this run knows the answer, whatever happens to the check.
          $addToSet: { readers: runId },
        },
      );
      if (matchedCount === 0) skip(NOT_YOURS);
      else {
        added++;
        locked.push(cardId);
      }
    }
  }
  if (added) await countChecks(runId, added);
  if (locked.length === 0) {
    throw new FlashcardError(
      409,
      `Nothing was saved.\n${notSaved.map(({ cardId, reason }) => `- Card ${cardId}: ${reason}`).join("\n")}\nCall next_task.`,
    );
  }

  // Read again, so what's shown is what was answered.
  const after = await trackDeck(deckId);
  const cards = (after?.cards ?? []).filter(
    (entry) => locked.includes(entry.card.id) && ownAnswer(entry, runId),
  );
  cards.sort((a, b) => locked.indexOf(a.card.id) - locked.indexOf(b.card.id));
  return { ...(await reveal(after?.deck ?? tracked.deck, cards, runId)), notSaved };
}

/* --------------------------------- Verdicts ------------------------------- */

type CheckInput = z.infer<typeof blindChecksInput>[number];

const toVerdicts = ({ cardId: _cardId, ...checks }: CheckInput): Verdict[] =>
  Object.entries(checks).flatMap(([check, result]) =>
    result ? [{ check, passed: result.passed, note: result.passed ? "" : result.note }] : [],
  );

export async function recordBlindChecks({
  runId,
  deckId,
  checks,
}: {
  runId: string;
  deckId: string;
  checks: CheckInput[];
}) {
  refuseRepeats(checks.map((check) => check.cardId));
  const tracked = await trackDeck(deckId);
  if (!tracked) throw new FlashcardError(404, "Deck not found");
  const entries = new Map(tracked.cards.map((entry) => [entry.card.id, entry]));

  const missing = checks.filter(({ cardId, diagram }) => {
    const entry = entries.get(cardId);
    return entry && !diagram && allImages(entry.card).length > 0;
  });
  if (missing.length) {
    throw new FlashcardError(
      400,
      `Nothing was saved. These cards have a diagram, so add the diagram check: ${missing.map(({ cardId }) => cardId).join(", ")}.`,
    );
  }

  const results: { cardId: string; result: "passed" | "failed" | "not_saved"; reason?: string }[] = [];
  for (const { diagram, ...input } of checks) {
    const { cardId } = input;
    const entry = entries.get(cardId);
    const answer = entry?.record?.answer;
    if (!entry || answer?.runId !== runId || entry.record?.claim?.runId !== runId) {
      results.push({ cardId, result: "not_saved", reason: NOT_YOURS });
      continue;
    }
    const { version } = entry;
    if (answer.hash !== version) {
      await release(deckId, cardId, runId);
      results.push({ cardId, result: "not_saved", reason: CHANGED });
      continue;
    }
    const verdicts = toVerdicts(
      diagram && allImages(entry.card).length ? { ...input, diagram } : input,
    );
    const passed = verdicts.every((verdict) => verdict.passed);
    // Failures count the agent's own attempts. A person's edit starts again.
    const failures = passed || !writeBehind(entry.record, version) ? 0 : (entry.record.failures ?? 0) + 1;
    const { matchedCount } = await FlashcardCardRecord.updateOne(
      { deckId, cardId, "claim.runId": runId, "answer.runId": runId, "answer.hash": version },
      {
        $set: { check: { runId, hash: version, passed, verdicts, at: new Date() }, failures },
        $unset: { claim: "", answer: "" },
      },
    );
    results.push(
      matchedCount > 0
        ? {
            cardId,
            result: passed ? "passed" : "failed",
            ...(failures >= MAX_FAILURES
              ? { reason: "It failed after two fixes, so it's taken out or put back to its live version." }
              : {}),
          }
        : { cardId, result: "not_saved", reason: NOT_YOURS },
    );
  }

  const submitted = await maybeSubmit(deckId);
  return {
    deckId,
    results,
    ...(submitted ? { deckSubmitted: true } : {}),
    next: await afterSave(runId, tracked.duet.planId ?? "", "Call next_task."),
  };
}
