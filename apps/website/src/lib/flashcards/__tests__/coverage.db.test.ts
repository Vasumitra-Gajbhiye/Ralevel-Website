// Syllabus coverage against the local test Mongo (docker, port 27028). Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run --no-file-parallelism src/lib/flashcards
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { Rating } from "../session";

const enabled = process.env.RUN_DB_TESTS === "1";
const SUBJECT = "fc-coverage-physics";
const RUN = "run_cccccccccccc";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: vi.fn(), revalidateDataTags: vi.fn() }));
vi.mock("@/lib/data/resources-homepage", () => ({ getCachedResourceSubjects: vi.fn() }));

const HEAD = { userId: "maeve", name: "Maeve", canPublish: true, via: "web" as const };

const OUTLINE = {
  subject: SUBJECT,
  board: "CAIE",
  level: "AS",
  code: "9702",
  years: "2025-2027",
  sourceUrl: "https://www.cambridgeinternational.org/Images/664565-syllabus.pdf",
  topics: [
    {
      id: "7",
      title: "Waves",
      points: [
        { id: "7.1.1", text: "describe wave motion" },
        { id: "7.1.2", text: "use displacement and amplitude" },
      ],
    },
    // No cards are written for this one.
    { id: "8", title: "Superposition", points: [{ id: "8.1.1", text: "explain superposition" }] },
  ],
};

describe.skipIf(!enabled)("Syllabus coverage (test database)", () => {
  let coverage: typeof import("../coverage");
  let outlines: typeof import("../agent/outlines");
  let agentCards: typeof import("../agent/cards");
  let service: typeof import("../service");
  let progress: typeof import("../progress");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Outline: typeof import("@/models/flashcardOutline").default;
  let Record: typeof import("@/models/flashcardCardRecord").default;
  let Progress: typeof import("@/models/flashcardProgress").default;
  let Subject: typeof import("@/models/resources2Data").default;

  let student: string;
  let asked = 0;
  const now = Date.now();

  const outline = async (extra: object = {}, approve = true) => {
    const { outlineId } = await outlines.submitOutline(
      RUN,
      z.object(outlines.outlineInput).parse({ ...OUTLINE, ...extra }),
    );
    if (approve) {
      await outlines.reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, HEAD);
    }
    return outlineId;
  };
  const publish = async (id: string) => {
    const { revision } = await service.getDeck(id);
    await service.runDeckAction(id, { action: "publish", revision, note: "" }, HEAD);
  };
  /** A published Duet deck. Each entry is the points of one card. */
  const duetDeck = async (outlineId: string, points: string[][], title = "Waves") => {
    const { deckId } = await agentCards.createDeckForAgent({
      outlineId,
      topicId: "7",
      title,
      description: "",
    });
    // At most 10 a call, and every question different, even across decks.
    for (let start = 0; start < points.length; start += 10) {
      await agentCards.addCardsForAgent({
        runId: RUN,
        deckId,
        outlineId,
        cards: agentCards.newCardsInput.parse(
          points.slice(start, start + 10).map((list) => {
            const n = ++asked;
            return { type: "basic", question: `Question number ${n}?`, answer: `Answer ${n}`, points: list };
          }),
        ),
      });
    }
    await publish(deckId);
    const { cards } = await service.getDeck(deckId);
    return { deckId, cardIds: cards.map((card) => card.id) };
  };
  const rate = (deckId: string, cardId: string, rating: Rating) =>
    progress.saveReviews(student, [{ deckId, cardId, rating, at: now }], new Date(now));
  const read = () =>
    coverage.getCoverage(student, [SUBJECT], coverage.findSubjectPointCards);

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    coverage = await import("../coverage");
    outlines = await import("../agent/outlines");
    agentCards = await import("../agent/cards");
    service = await import("../service");
    progress = await import("../progress");
    Deck = (await import("@/models/flashcardDeck")).default;
    Outline = (await import("@/models/flashcardOutline")).default;
    Record = (await import("@/models/flashcardCardRecord")).default;
    Progress = (await import("@/models/flashcardProgress")).default;
    Subject = (await import("@/models/resources2Data")).default;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck.init(), Outline.init(), Record.init(), Progress.init()]);
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({ slug: SUBJECT, subject: "Test coverage" });
  });

  const clear = () =>
    Promise.all([Deck, Outline, Record, Progress].map((model) => model.deleteMany({})));
  beforeEach(async () => {
    await clear();
    student = new mongoose.Types.ObjectId().toString();
  });
  afterAll(async () => {
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await clear();
    await mongoose.disconnect();
  });

  it("needs every card of a point learned, and counts points without cards", async () => {
    const outlineId = await outline();
    const { deckId, cardIds } = await duetDeck(outlineId, [["7.1.1"], ["7.1.1"], ["7.1.2"]]);
    const [a, b, c] = cardIds;

    expect(await read()).toEqual({});

    await rate(deckId, a, "got_it");
    expect(await read()).toEqual({
      [SUBJECT]: [{ outlineId, label: "CAIE 9702 AS", learnedPoints: 0, totalPoints: 3 }],
    });

    await rate(deckId, b, "almost");
    expect((await read())[SUBJECT][0].learnedPoints).toBe(1);

    // 8.1.1 has no cards, so 3 of 3 can't happen.
    await rate(deckId, c, "got_it");
    expect((await read())[SUBJECT][0]).toMatchObject({ learnedPoints: 2, totalPoints: 3 });
  });

  it("stops counting a point once one of its cards is forgotten", async () => {
    const outlineId = await outline();
    const { deckId, cardIds } = await duetDeck(outlineId, [["7.1.1"]]);
    await rate(deckId, cardIds[0], "got_it");
    expect((await read())[SUBJECT][0].learnedPoints).toBe(1);
    // A rating within 12 hours is ignored, so make the card due again.
    await Progress.updateOne({ cardId: cardIds[0] }, { $set: { lastReview: new Date(now - 2 * 86400000) } });
    await progress.saveReviews(
      student,
      [{ deckId, cardId: cardIds[0], rating: "forgot", at: now + 1000 }],
      new Date(now + 1000),
    );
    expect((await read())[SUBJECT][0].learnedPoints).toBe(0);
  });

  it("drops the tag of a card staff edited", async () => {
    const outlineId = await outline();
    const { deckId, cardIds } = await duetDeck(outlineId, [["7.1.1"], ["7.1.2"]]);
    expect((await coverage.findSubjectPointCards(SUBJECT))[0].points).toEqual({
      "7.1.1": [`${deckId}:${cardIds[0]}`],
      "7.1.2": [`${deckId}:${cardIds[1]}`],
    });

    const deck = await service.getDeck(deckId);
    await service.updateDeck(
      deckId,
      {
        subject: deck.subject,
        title: deck.title,
        description: deck.description,
        topic: deck.topic,
        board: deck.board,
        level: deck.level,
        revision: deck.revision,
        cards: deck.cards.map((card, i) =>
          i === 0 && card.type === "basic" ? { ...card, answer: "Edited by staff" } : card,
        ),
      } as Parameters<typeof service.updateDeck>[1],
      HEAD,
    );
    // The working copy changed but students still see what Duet wrote.
    expect(Object.keys((await coverage.findSubjectPointCards(SUBJECT))[0].points)).toHaveLength(2);
    await publish(deckId);
    const [after] = await coverage.findSubjectPointCards(SUBJECT);
    expect(after.points).toEqual({ "7.1.2": [`${deckId}:${cardIds[1]}`] });
    expect(after.totalPoints).toBe(3);
  });

  it("ignores outlines that aren't approved", async () => {
    await outline({}, false);
    expect(await coverage.findSubjectPointCards(SUBJECT)).toEqual([]);
  });

  it("counts a card only for the outline it was written for, and hides untouched outlines", async () => {
    const as = await outline();
    // Same point ids, another syllabus.
    const a2 = await outline({ level: "A2" });
    const { deckId, cardIds } = await duetDeck(as, [["7.1.1"]]);
    await duetDeck(a2, [["7.1.2"]], "A2 waves");

    const found = await coverage.findSubjectPointCards(SUBJECT);
    expect(found.map((entry) => entry.label)).toEqual(["CAIE 9702 A2", "CAIE 9702 AS"]);
    expect(Object.keys(found[0].points)).toEqual(["7.1.2"]);
    expect(Object.keys(found[1].points)).toEqual(["7.1.1"]);

    await rate(deckId, cardIds[0], "got_it");
    expect(await read()).toEqual({
      [SUBJECT]: [{ outlineId: as, label: "CAIE 9702 AS", learnedPoints: 1, totalPoints: 3 }],
    });
  });

  it("leaves out cards that are no longer live", async () => {
    const outlineId = await outline();
    const { deckId, cardIds } = await duetDeck(outlineId, [["7.1.1"], ["7.1.2"]]);
    const deck = await service.getDeck(deckId);
    await service.updateDeck(
      deckId,
      {
        subject: deck.subject,
        title: deck.title,
        description: deck.description,
        topic: deck.topic,
        board: deck.board,
        level: deck.level,
        revision: deck.revision,
        cards: deck.cards.slice(1),
      } as Parameters<typeof service.updateDeck>[1],
      HEAD,
    );
    await publish(deckId);
    expect((await coverage.findSubjectPointCards(SUBJECT))[0].points).toEqual({
      "7.1.2": [`${deckId}:${cardIds[1]}`],
    });
  });

  it("stays fast for a student with 10,000 progress rows", async () => {
    const outlineId = await outline();
    const { deckId, cardIds } = await duetDeck(
      outlineId,
      Array.from({ length: 40 }, (_, i) => [i % 2 ? "7.1.1" : "7.1.2"]),
    );
    const row = (deck: mongoose.Types.ObjectId, cardId: string, i: number) => ({
      userId: new mongoose.Types.ObjectId(student),
      deckId: deck,
      cardId,
      due: new Date(now + 86400000),
      lastReview: new Date(now),
      interval: 3,
      stability: 3,
      difficulty: 5,
      reps: 1,
      lapses: 0,
      state: 2,
      lastRating: i % 4 === 0 ? "forgot" : "got_it",
    });
    await Progress.insertMany(
      [
        ...Array.from({ length: 9960 }, (_, i) => row(new mongoose.Types.ObjectId(), `c${i}`, i)),
        ...cardIds.map((cardId, i) => row(new mongoose.Types.ObjectId(deckId), cardId, i + 1)),
      ],
      { lean: true },
    );
    const outlinesFound = await coverage.findSubjectPointCards(SUBJECT);
    const cached = async () => outlinesFound;
    await coverage.getCoverage(student, [SUBJECT], cached); // warm up

    const time = async (fn: () => Promise<unknown>) => {
      const start = performance.now();
      await fn();
      return performance.now() - start;
    };
    const readMs = await time(() => coverage.getCoverage(student, [SUBJECT], cached));
    const buildMs = await time(() => coverage.findSubjectPointCards(SUBJECT));
    console.info(
      `10,000 rows: coverage ${readMs.toFixed(1)} ms (cached outlines), outline build ${buildMs.toFixed(1)} ms`,
    );
    expect(readMs).toBeLessThan(100);
    expect((await read())[SUBJECT][0]).toMatchObject({ totalPoints: 3 });

    const plan = await Progress.find({ deckId: { $in: [deckId] }, userId: student }).explain(
      "executionStats",
    );
    const { executionStats } = plan as unknown as { executionStats: { totalDocsExamined: number } };
    expect(executionStats.totalDocsExamined).toBe(40);
  });
});
