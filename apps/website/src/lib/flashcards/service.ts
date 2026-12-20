// Every operation on flashcard decks. The admin API calls these, and so will
// the MCP server: an MCP actor simply never has `canPublish`, which sends
// AI-made decks through review. Callers validate input with the schemas in
// lib/validation/flashcards and refresh caches afterwards.

import connectDB from "@/lib/mongodb";
import { buildPaginatedResponse, type PaginatedResult } from "@/lib/pagination";
import { slugify } from "@/lib/slugify";
import {
  MAX_CARDS_PER_DECK,
  MAX_DECK_BYTES,
  type CardInput,
  type DeckAction,
  type DeckInput,
  type DeckSource,
  type DeckUpdate,
} from "@/lib/validation/flashcards";
import FlashcardCardRecord from "@/models/flashcardCardRecord";
import FlashcardDeck from "@/models/flashcardDeck";
import FlashcardProgress from "@/models/flashcardProgress";
import resources2Data from "@/models/resources2Data";
import { randomUUID } from "crypto";
import mongoose from "mongoose";
import { toCard } from "./cards";
import { FlashcardError } from "./errors";
import { canAct, canDelete, canEdit, type DeckState, type DeckViewer } from "./rules";
import { mapCardText, stripForeignImages } from "./text";
import type {
  AdminDeck,
  AdminDeckRow,
  Card,
  DeckDetails,
  DeckEvent,
  DeckPerson,
  DeckStatus,
} from "./types";
import { cardVersion } from "./version";

export type DeckActor = DeckViewer & { name: string; via: "web" | "mcp" };

export type SaveResult = {
  id: string;
  revision: number;
  /** Ids of the cards that were sent, in the same order. */
  cardIds: string[];
  warnings: string[];
};

type DeckDoc = DeckDetails & {
  _id: mongoose.Types.ObjectId;
  subject: string;
  slug: string;
  cards: Card[];
  cardCount: number;
  source: DeckSource;
  status: DeckStatus;
  reviewNote?: string;
  submittedBy?: DeckPerson | null;
  live?: (DeckDetails & { cards: Card[]; cardCount: number; publishedAt: Date }) | null;
  firstPublishedAt?: Date | null;
  duet?: { submitWhenChecked?: boolean };
  revision: number;
  updatedBy: DeckPerson;
  updatedAt: Date;
  history?: (Omit<DeckEvent, "at"> & { at: Date })[];
};

const HISTORY_LIMIT = 50;
/** Everything the list and the rules need, without the cards. */
const SUMMARY = { cards: 0, "live.cards": 0, history: 0 } as const;

const notFound = () => new FlashcardError(404, "Deck not found");
const stale = () =>
  new FlashcardError(
    409,
    "Someone else changed this deck since you opened it. Reload to see their changes.",
    "stale",
  );
const denied = (message: string) => new FlashcardError(403, message);

const person = (actor: DeckActor): DeckPerson => ({ userId: actor.userId, name: actor.name });

function pushEvent(type: DeckEvent["type"], actor: DeckActor, note = "") {
  return {
    history: {
      $each: [{ type, by: person(actor), via: actor.via, note, at: new Date() }],
      $slice: -HISTORY_LIMIT,
    },
  };
}

function stateOf(doc: DeckDoc): DeckState {
  return {
    status: doc.status,
    isLive: Boolean(doc.live),
    everLive: Boolean(doc.firstPublishedAt),
    cardCount: doc.cardCount,
    submittedByUserId: doc.submittedBy?.userId ?? null,
  };
}

async function findDeck(id: string, projection: Record<string, 0> = {}): Promise<DeckDoc> {
  if (!mongoose.Types.ObjectId.isValid(id)) throw notFound();
  await connectDB();
  const doc = await FlashcardDeck.findById(id, projection).lean<DeckDoc | null>();
  if (!doc) throw notFound();
  return doc;
}

/* ---------------------------------- Cards --------------------------------- */

/**
 * Gives new cards an id, keeps the ids of `known` ones, and removes images we
 * don't host. An id that isn't from this deck is replaced, so progress rows
 * can never point at two cards. `newIds` gives new cards ids chosen by a
 * trusted caller.
 */
function prepareCards(
  cards: CardInput[],
  known: ReadonlySet<string>,
  newIds: readonly string[] = [],
) {
  const used = new Set<string>();
  let removedImages = 0;

  const prepared = cards.map((input, index): Card => {
    const id =
      input.id && known.has(input.id) && !used.has(input.id)
        ? input.id
        : (newIds[index] ?? randomUUID());
    used.add(id);
    const card = mapCardText(input, (text) => {
      const result = stripForeignImages(text);
      removedImages += result.removed;
      return result.text;
    });
    return { ...card, id };
  });

  const emptied = prepared.findIndex((card) =>
    card.type === "basic" ? !card.question || !card.answer : !card.text,
  );
  if (emptied >= 0) {
    throw new FlashcardError(
      400,
      `Card ${emptied + 1}: its image is hosted on another site. Upload the image instead.`,
    );
  }

  const warnings = removedImages
    ? [
        `${removedImages} ${removedImages === 1 ? "image was" : "images were"} removed because ${
          removedImages === 1 ? "it's" : "they're"
        } hosted on another site. Upload images instead.`,
      ]
    : [];
  return { cards: prepared, warnings };
}

function assertSize(cards: Card[]) {
  if (cards.length > MAX_CARDS_PER_DECK) {
    throw new FlashcardError(400, `A deck can have ${MAX_CARDS_PER_DECK} cards at most`);
  }
  if (Buffer.byteLength(JSON.stringify(cards)) > MAX_DECK_BYTES) {
    throw new FlashcardError(400, "This deck is too big. Split it into smaller decks.");
  }
}

/* ---------------------------------- Slugs --------------------------------- */

async function assertSubject(subject: string) {
  if (!(await resources2Data.exists({ slug: subject }))) {
    throw new FlashcardError(400, "That subject doesn't exist");
  }
}

async function freeSlug(subject: string, title: string, excludeId?: string): Promise<string> {
  const base =
    slugify(title)
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) || "deck";
  for (let i = 1; i < 100; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const clash = await FlashcardDeck.exists({
      subject,
      slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    });
    if (!clash) return slug;
  }
  return `${base}-${randomUUID().slice(0, 8)}`;
}

const isDuplicateKey = (error: unknown) => (error as { code?: number } | null)?.code === 11000;

/* ---------------------------------- Reads --------------------------------- */

async function subjectNames(): Promise<Map<string, string>> {
  const docs = await resources2Data
    .find({}, { _id: 0, slug: 1, subject: 1 })
    .lean<{ slug: string; subject: string }[]>();
  return new Map(docs.map((doc) => [doc.slug, doc.subject]));
}

export async function listSubjects(): Promise<{ slug: string; name: string }[]> {
  await connectDB();
  return [...(await subjectNames())]
    .map(([slug, name]) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function toRow(doc: DeckDoc, names: Map<string, string>): AdminDeckRow {
  return {
    id: String(doc._id),
    subject: doc.subject,
    subjectName: names.get(doc.subject) ?? doc.subject,
    slug: doc.slug,
    title: doc.title,
    description: doc.description ?? "",
    board: doc.board ?? "",
    level: doc.level ?? "",
    topic: doc.topic ?? "",
    cardCount: doc.cardCount,
    source: doc.source,
    status: doc.status,
    isLive: Boolean(doc.live),
    updatedAt: new Date(doc.updatedAt).toISOString(),
    updatedBy: doc.updatedBy.name,
  };
}

export const DECK_VIEWS = ["all", "review", "draft", "live"] as const;
export type DeckView = (typeof DECK_VIEWS)[number];

const VIEW_FILTERS: Record<DeckView, Record<string, unknown>> = {
  all: {},
  review: { status: "in_review" },
  draft: { status: { $in: ["draft", "changes_requested"] } },
  live: { live: { $ne: null } },
};

export type DeckFilters = {
  /** Text in the title, topic or subject name. */
  q?: string;
  subject?: string;
  board?: string;
  level?: string;
  status?: DeckStatus;
};

export async function listDecks({
  q = "",
  view = "all",
  subject,
  board,
  level,
  status,
  page = 1,
  limit = 30,
}: DeckFilters & {
  view?: DeckView;
  page?: number;
  limit?: number;
}): Promise<PaginatedResult<AdminDeckRow>> {
  await connectDB();
  const names = await subjectNames();
  const filter: Record<string, unknown> = {
    ...VIEW_FILTERS[view],
    ...(subject ? { subject } : {}),
    ...(board ? { board } : {}),
    ...(level ? { level } : {}),
    ...(status ? { status } : {}),
  };

  if (q) {
    const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const subjects = [...names].filter(([, name]) => pattern.test(name)).map(([slug]) => slug);
    filter.$or = [{ title: pattern }, { topic: pattern }, { subject: { $in: subjects } }];
  }

  const [docs, total] = await Promise.all([
    FlashcardDeck.find(filter, SUMMARY)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<DeckDoc[]>(),
    FlashcardDeck.countDocuments(filter),
  ]);
  return buildPaginatedResponse(
    docs.map((doc) => toRow(doc, names)),
    total,
    page,
    limit,
  );
}

export async function countDecksInReview(): Promise<number> {
  await connectDB();
  return FlashcardDeck.countDocuments({ status: "in_review" });
}

export async function getDeck(id: string): Promise<AdminDeck> {
  const doc = await findDeck(id);
  const { live } = doc;
  return {
    ...toRow(doc, await subjectNames()),
    revision: doc.revision,
    cards: doc.cards.map(toCard),
    live: live
      ? {
          title: live.title,
          description: live.description ?? "",
          board: live.board ?? "",
          level: live.level ?? "",
          topic: live.topic ?? "",
          cards: live.cards.map(toCard),
          publishedAt: new Date(live.publishedAt).toISOString(),
        }
      : null,
    everLive: Boolean(doc.firstPublishedAt),
    reviewNote: doc.reviewNote ?? "",
    submittedBy: doc.submittedBy ?? null,
    history: (doc.history ?? []).map((event) => ({
      type: event.type,
      by: { userId: event.by.userId, name: event.by.name },
      via: event.via,
      note: event.note ?? "",
      at: new Date(event.at).toISOString(),
    })),
  };
}

/* --------------------------------- Writes --------------------------------- */

/** `duet` links the deck to a plan topic. Only for server code, never from a request. */
export async function createDeck(
  input: DeckInput,
  actor: DeckActor,
  duet?: { planId: string; topicId: string },
): Promise<SaveResult> {
  await connectDB();
  await assertSubject(input.subject);
  const { cards, warnings } = prepareCards(input.cards, new Set());
  assertSize(cards);

  const { cards: _cards, ...details } = input;
  // Two people can pick the same title at once; the unique index decides.
  for (let attempt = 0; ; attempt++) {
    try {
      const doc = await FlashcardDeck.create({
        ...details,
        slug: await freeSlug(input.subject, input.title),
        cards,
        cardCount: cards.length,
        ...(duet ? { duet } : {}),
        createdBy: person(actor),
        updatedBy: person(actor),
        history: [{ type: "created", by: person(actor), via: actor.via, at: new Date() }],
      });
      return { id: String(doc._id), revision: 0, cardIds: cards.map((c) => c.id), warnings };
    } catch (error) {
      if (!isDuplicateKey(error) || attempt >= 3) throw error;
    }
  }
}

const LOCKED = "This deck is in review, so it can't be edited right now.";

/**
 * Editing a live or approved deck makes it a draft again (students keep seeing
 * the live copy). In review and changes requested, it stays where it is.
 */
const statusAfterEdit = (status: DeckStatus): DeckStatus =>
  status === "published" ? "draft" : status;

const knownIds = (doc: DeckDoc) =>
  new Set([...doc.cards, ...(doc.live?.cards ?? [])].map((card) => card.id));

export async function updateDeck(
  id: string,
  input: DeckUpdate,
  actor: DeckActor,
): Promise<SaveResult> {
  const doc = await findDeck(id);
  if (!canEdit(stateOf(doc), actor)) throw denied(LOCKED);
  if (doc.revision !== input.revision) throw stale();

  const movesSubject = input.subject !== doc.subject;
  if (movesSubject) {
    if (doc.live) {
      throw new FlashcardError(400, "Unpublish the deck before moving it to another subject.");
    }
    await assertSubject(input.subject);
  }

  const { cards, warnings } = prepareCards(input.cards, knownIds(doc));
  assertSize(cards);

  // The address follows the title until students have seen it.
  const slug =
    movesSubject || (!doc.firstPublishedAt && input.title !== doc.title)
      ? await freeSlug(input.subject, input.title, id)
      : doc.slug;

  const { cards: _cards, revision: _revision, ...details } = input;
  const result = await FlashcardDeck.updateOne(
    { _id: id, revision: doc.revision, status: doc.status },
    {
      $set: {
        ...details,
        slug,
        cards,
        cardCount: cards.length,
        status: statusAfterEdit(doc.status),
        updatedBy: person(actor),
      },
      $inc: { revision: 1 },
    },
    { runValidators: true },
  );
  if (result.matchedCount === 0) throw stale();
  return { id, revision: doc.revision + 1, cardIds: cards.map((c) => c.id), warnings };
}

const countCards = (count: number) => `${count} ${count === 1 ? "card" : "cards"}`;

/**
 * Adds cards to the end. No revision needed, so importers and AI can append.
 * `newIds` is for server code that must know the ids before saving: one fresh
 * UUID per card, never taken from a request.
 */
export async function addCards(
  id: string,
  input: { cards: CardInput[]; source: DeckSource },
  actor: DeckActor,
  newIds: readonly string[] = [],
): Promise<SaveResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const doc = await findDeck(id);
    if (!canEdit(stateOf(doc), actor)) throw denied(LOCKED);

    const { cards, warnings } = prepareCards(input.cards, new Set(), newIds);
    const all = [...doc.cards, ...cards];
    assertSize(all);

    const result = await FlashcardDeck.updateOne(
      { _id: id, revision: doc.revision, status: doc.status },
      {
        $set: {
          cards: all,
          cardCount: all.length,
          status: statusAfterEdit(doc.status),
          updatedBy: person(actor),
          // Reviewers should know some cards weren't typed by hand.
          ...(input.source !== "manual" && doc.source !== "ai" ? { source: input.source } : {}),
        },
        $inc: { revision: 1 },
        $push: pushEvent("cards_added", actor, countCards(cards.length)),
      },
    );
    if (result.matchedCount > 0) {
      return { id, revision: doc.revision + 1, cardIds: cards.map((c) => c.id), warnings };
    }
  }
  throw stale();
}

export type CardEdit = { cardId: string; /** cardVersion() of the card being replaced. */ version: string };

/** Refuses edits made from an old copy of a card, naming each one. */
export function assertCurrentCards(cards: readonly Card[], edits: readonly CardEdit[]) {
  const versions = new Map(cards.map((card) => [card.id, cardVersion(toCard(card))]));
  const problems = edits.flatMap(({ cardId, version }) => {
    const current = versions.get(cardId);
    if (current === version) return [];
    return current ? `Card ${cardId} has changed.` : `Card ${cardId} is no longer in this deck.`;
  });
  if (problems.length) {
    throw new FlashcardError(
      409,
      `${problems.join(" ")} Nothing was saved. Read the deck again and redo the edit.`,
      "stale",
    );
  }
}

/**
 * Replaces some cards, keeping their ids and places. Each edit names the card
 * version it was based on, so changes to other cards don't get in the way.
 * Saves every edit or none.
 */
export async function updateCards(
  id: string,
  edits: (CardEdit & { card: CardInput })[],
  actor: DeckActor,
): Promise<SaveResult> {
  const ids = new Set(edits.map((edit) => edit.cardId));
  if (ids.size !== edits.length) {
    throw new FlashcardError(400, "The same card is listed twice. Send each card once.");
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    const doc = await findDeck(id);
    if (!canEdit(stateOf(doc), actor)) throw denied(LOCKED);
    assertCurrentCards(doc.cards, edits);

    const { cards, warnings } = prepareCards(
      edits.map(({ cardId, card }) => ({ ...card, id: cardId })),
      ids,
    );
    const edited = new Map(cards.map((card) => [card.id, card]));
    const all = doc.cards.map((card) => edited.get(card.id) ?? card);
    assertSize(all);

    const result = await FlashcardDeck.updateOne(
      { _id: id, revision: doc.revision, status: doc.status },
      {
        $set: {
          cards: all,
          status: statusAfterEdit(doc.status),
          updatedBy: person(actor),
          // Reviewers should know some cards weren't typed by hand.
          ...(actor.via === "mcp" ? { source: "ai" } : {}),
        },
        $inc: { revision: 1 },
        $push: pushEvent("cards_edited", actor, countCards(cards.length)),
      },
    );
    if (result.matchedCount > 0) {
      return { id, revision: doc.revision + 1, cardIds: cards.map((c) => c.id), warnings };
    }
  }
  throw stale();
}

/**
 * Takes cards out of the working copy. A live one goes back to its live version
 * instead, so students never lose a card this way. Cards that are already gone
 * are fine: the call may be a repeat.
 */
export async function dropCards(
  id: string,
  drops: CardEdit[],
  actor: DeckActor,
  note: string,
): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const doc = await findDeck(id);
    if (!canEdit(stateOf(doc), actor)) throw denied(LOCKED);
    const present = new Set(doc.cards.map((card) => card.id));
    const ids = new Set(drops.map(({ cardId }) => cardId).filter((cardId) => present.has(cardId)));
    if (ids.size === 0) return;
    assertCurrentCards(doc.cards, drops.filter(({ cardId }) => ids.has(cardId)));

    const live = new Map((doc.live?.cards ?? []).map((card) => [card.id, card]));
    const cards = doc.cards.flatMap((card) => (ids.has(card.id) ? (live.get(card.id) ?? []) : card));
    const result = await FlashcardDeck.updateOne(
      { _id: id, revision: doc.revision, status: doc.status },
      {
        $set: {
          cards,
          cardCount: cards.length,
          status: statusAfterEdit(doc.status),
          updatedBy: person(actor),
        },
        $inc: { revision: 1 },
        $push: pushEvent("cards_removed", actor, note),
      },
    );
    if (result.matchedCount > 0) return;
  }
  throw stale();
}

const DENIED: Record<DeckAction, string> = {
  submit: "This deck can't be submitted. It needs at least one card and something new to review.",
  withdraw: "Only the person who submitted a deck can withdraw it.",
  request_changes: "Only reviewers can ask for changes, and only while a deck is in review.",
  publish: "This deck can't be published. It needs at least one card and something new to publish.",
  unpublish: "Only reviewers can take a live deck down.",
  discard: "There are no unpublished changes you can discard.",
};

const workingDetails = (doc: DeckDoc): DeckDetails => ({
  title: doc.title,
  description: doc.description,
  board: doc.board,
  level: doc.level,
  topic: doc.topic,
});

export async function runDeckAction(
  id: string,
  { action, revision, note }: { action: DeckAction; revision: number; note: string },
  actor: DeckActor,
): Promise<{ revision: number; status: DeckStatus }> {
  const doc = await findDeck(id);
  if (doc.revision !== revision) throw stale();
  if (!canAct(action, stateOf(doc), actor)) throw denied(DENIED[action]);

  const now = new Date();
  const closeReview = { submittedBy: null, submittedAt: null, reviewNote: "" };
  let status: DeckStatus;
  let set: Record<string, unknown>;
  let event: DeckEvent["type"];

  switch (action) {
    case "submit":
      status = "in_review";
      set = { submittedBy: person(actor), submittedAt: now, reviewNote: "" };
      event = "submitted";
      break;
    case "withdraw":
      status = "draft";
      set = closeReview;
      event = "withdrawn";
      break;
    case "request_changes":
      status = "changes_requested";
      set = { reviewNote: note };
      event = "changes_requested";
      break;
    case "publish":
      status = "published";
      set = {
        ...closeReview,
        live: {
          ...workingDetails(doc),
          cards: doc.cards,
          cardCount: doc.cards.length,
          publishedAt: now,
        },
        ...(doc.firstPublishedAt ? {} : { firstPublishedAt: now }),
      };
      event = "published";
      break;
    case "unpublish":
      // A review in progress carries on; only a fully live deck drops to draft.
      status = statusAfterEdit(doc.status);
      set = { live: null };
      event = "unpublished";
      break;
    case "discard": {
      const { cards, cardCount, publishedAt: _publishedAt, ...details } = doc.live!;
      status = "published";
      set = { ...closeReview, ...details, cards, cardCount };
      event = "discarded";
      break;
    }
  }

  const result = await FlashcardDeck.updateOne(
    { _id: id, revision: doc.revision, status: doc.status },
    {
      $set: { ...set, status, updatedBy: person(actor) },
      // A request to submit is used up by whatever happens to the deck next.
      ...(doc.duet?.submitWhenChecked ? { $unset: { "duet.submitWhenChecked": "" } } : {}),
      $inc: { revision: 1 },
      $push: pushEvent(event, actor, note),
    },
  );
  if (result.matchedCount === 0) throw stale();
  return { revision: doc.revision + 1, status };
}

export async function deleteDeck(id: string, actor: DeckActor): Promise<void> {
  const doc = await findDeck(id, SUMMARY);
  if (!canDelete(stateOf(doc), actor)) {
    throw denied("Only reviewers can delete a deck that's in review or has been live.");
  }
  const result = await FlashcardDeck.deleteOne({ _id: id, revision: doc.revision });
  if (result.deletedCount === 0) throw stale();
  await Promise.all([
    FlashcardProgress.deleteMany({ deckId: id }),
    FlashcardCardRecord.deleteMany({ deckId: id }),
  ]);
}
