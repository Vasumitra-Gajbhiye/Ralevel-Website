// Saved progress against the local test Mongo (docker, port 27028). Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/flashcards
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Rating } from "../session";

const enabled = process.env.RUN_DB_TESTS === "1";
const SUBJECT = "fc-progress-physics";
const HOUR = 60 * 60 * 1000;

const { session } = vi.hoisted(() => ({ session: { current: null as unknown } }));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => session.current }));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: vi.fn() }));
vi.mock("@/lib/data/resources-homepage", () => ({ getCachedResourceSubjects: vi.fn() }));

const HEAD = { userId: "maeve", name: "Maeve", canPublish: true, via: "web" as const };

describe.skipIf(!enabled)("Flashcard progress (test database)", () => {
  let service: typeof import("../service");
  let progress: typeof import("../progress");
  let stats: typeof import("../stats");
  let pub: typeof import("../public");
  let api: typeof import("@/app/api/flashcards/reviews/route");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Progress: typeof import("@/models/flashcardProgress").default;
  let Subject: typeof import("@/models/resources2Data").default;

  let student: string;
  let now: number;

  const publish = async (id: string) => {
    const { revision } = await service.getDeck(id);
    await service.runDeckAction(id, { action: "publish", revision, note: "" }, HEAD);
  };
  const makeDeck = async (count: number, title = "Waves") => {
    const { id, cardIds } = await service.createDeck(
      {
        subject: SUBJECT,
        title,
        description: "",
        board: "",
        level: "",
        topic: "",
        source: "manual",
        cards: Array.from({ length: count }, (_, i) => ({
          type: "basic" as const,
          question: `Q${i + 1}`,
          answer: "A",
          hint: "",
          explanation: "",
          tags: [],
        })),
      },
      HEAD,
    );
    await publish(id);
    return { id, cardIds };
  };
  const editCards = async (
    id: string,
    edit: (cards: Awaited<ReturnType<typeof service.getDeck>>["cards"]) => unknown[],
  ) => {
    const { subject, title, description, topic, revision, cards } = await service.getDeck(id);
    const input = { subject, title, description, topic, revision, board: "", level: "" } as const;
    await service.updateDeck(id, { ...input, cards: edit(cards) as typeof cards }, HEAD);
    await publish(id);
  };
  const rate = (deckId: string, cardId: string, rating: Rating, at = now) =>
    progress.saveReviews(student, [{ deckId, cardId, rating, at }], new Date(at));
  const deckCards = async () =>
    progress.getDeckCards(student, (await pub.findLiveDeck(SUBJECT, "waves"))!);

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    service = await import("../service");
    progress = await import("../progress");
    stats = await import("../stats");
    pub = await import("../public");
    api = await import("@/app/api/flashcards/reviews/route");
    Deck = (await import("@/models/flashcardDeck")).default;
    Progress = (await import("@/models/flashcardProgress")).default;
    Subject = (await import("@/models/resources2Data")).default;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck.init(), Progress.init()]);
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({ slug: SUBJECT, subject: "Test progress" });
  });

  beforeEach(async () => {
    await Promise.all([Deck.deleteMany({ subject: SUBJECT }), Progress.deleteMany({})]);
    student = new mongoose.Types.ObjectId().toString();
    now = Date.now();
    session.current = { userId: "clerk_student", userData: { id: student } };
  });

  afterAll(async () => {
    await Deck?.deleteMany({ subject: SUBJECT });
    await Progress?.deleteMany({});
    await Subject?.collection.deleteOne({ slug: SUBJECT });
    await mongoose.disconnect();
  });

  it("limits dashboard activity to this student's live cards and counts unseen cards separately", async () => {
    const { id, cardIds } = await makeDeck(3);
    await rate(id, cardIds[0], "got_it");
    await rate(id, cardIds[1], "forgot", now - 48 * HOUR);
    expect(await stats.getStudyProgress(student, new Date(now))).toEqual([expect.objectContaining({
      href: `/flashcards/${SUBJECT}/waves`, total: 3, learned: 1, due: 1, unseen: 1, lastReview: now,
    })]);
    expect(await stats.getStudyProgress(new mongoose.Types.ObjectId().toString())).toEqual([]);
    await editCards(id, cards => cards.slice(1));
    expect(await stats.getStudyProgress(student)).toMatchObject([{total: 2, learned: 0, due: 1, unseen: 1}]);
    const {revision} = await service.getDeck(id);
    await service.runDeckAction(id,{action:"unpublish", revision, note:""},HEAD);
    expect(await stats.getStudyProgress(student)).toEqual([]);
  });

  it("shows due cards first, then up to 20 new ones", async () => {
    const { id, cardIds } = await makeDeck(25);
    expect((await deckCards()).map((c) => c.id)).toEqual(cardIds.slice(0, 20));

    await rate(id, cardIds[0], "got_it");
    await rate(id, cardIds[3], "forgot", now - 48 * HOUR);
    await rate(id, cardIds[2], "forgot", now - 72 * HOUR);
    const cards = await deckCards();
    expect(cards.slice(0, 3).map((c) => c.id)).toEqual([cardIds[2], cardIds[3], cardIds[1]]);
    expect(cards).toHaveLength(22);
    expect(cards[0].deckId).toBe(id);

    expect(await progress.countDue(student)).toBe(2);
    expect((await progress.getReviewCards(student)).map((c) => c.id)).toEqual([
      cardIds[2],
      cardIds[3],
    ]);
    expect(await progress.countDue(new mongoose.Types.ObjectId().toString())).toBe(0);
  });

  it("counts a repeated batch once, even when sent twice at the same time", async () => {
    const { id, cardIds } = await makeDeck(2);
    const batch = cardIds.map((cardId) => ({
      deckId: id,
      cardId,
      rating: "got_it" as const,
      at: now,
    }));
    const send = () => progress.saveReviews(student, batch);
    await Promise.all([send(), send(), send()]);
    await send();
    const rows = await Progress.find({ userId: student }).lean<{ reps: number }[]>();
    expect(rows.map((row) => row.reps)).toEqual([1, 1]);

    await rate(id, cardIds[0], "got_it", now + 72 * HOUR);
    const row = await Progress.findOne({ cardId: cardIds[0] }).lean<{ reps: number } | null>();
    expect(row?.reps).toBe(2);
  });

  it("keeps progress when a card is edited, and stops counting removed cards", async () => {
    const { id, cardIds } = await makeDeck(2);
    for (const cardId of cardIds) await rate(id, cardId, "forgot", now - 48 * HOUR);
    await editCards(id, (cards) => [{ ...cards[0], question: "Better question" }]);

    expect(await progress.countDue(student)).toBe(1);
    const [card, ...rest] = await progress.getReviewCards(student);
    expect(card).toMatchObject({ id: cardIds[0], question: "Better question" });
    expect(rest).toEqual([]);

    // A removed card can't be rated either.
    const before = await Progress.findOne({ cardId: cardIds[1] }).lean();
    await rate(id, cardIds[1], "got_it");
    expect(await Progress.findOne({ cardId: cardIds[1] }).lean()).toEqual(before);
  });

  it("hides unpublished decks and forgets deleted ones", async () => {
    const { id, cardIds } = await makeDeck(1);
    await rate(id, cardIds[0], "forgot", now - 48 * HOUR);
    const { revision } = await service.getDeck(id);
    await service.runDeckAction(id, { action: "unpublish", revision, note: "" }, HEAD);
    expect(await progress.countDue(student)).toBe(0);
    expect(await progress.getReviewCards(student)).toEqual([]);

    await publish(id);
    expect(await progress.countDue(student)).toBe(1);
    await service.deleteDeck(id, HEAD);
    expect(await Progress.countDocuments({ deckId: id })).toBe(0);
  });

  it("saves through the API only for signed-in students on our own site", async () => {
    const { id, cardIds } = await makeDeck(1);
    const post = (body: unknown, origin = "http://localhost") =>
      api.POST(
        new Request("http://localhost/api/flashcards/reviews", {
          method: "POST",
          headers: { host: "localhost", origin, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
    const good = { reviews: [{ deckId: id, cardId: cardIds[0], rating: "got_it", at: now }] };

    expect((await post(good, "https://evil.example")).status).toBe(403);
    expect((await post({ reviews: [] })).status).toBe(400);
    expect((await post({ reviews: [{ ...good.reviews[0], rating: "easy" }] })).status).toBe(400);
    session.current = null;
    expect((await post(good)).status).toBe(401);
    expect(await Progress.countDocuments({})).toBe(0);

    session.current = { userId: "clerk_student", userData: { id: student } };
    expect((await post(good)).status).toBe(200);
    expect(await Progress.countDocuments({ userId: student })).toBe(1);
  });

  it("counts learned and due cards in a deck, live cards only", async () => {
    const { id, cardIds } = await makeDeck(5);
    const deck = async () => (await pub.findLiveDeck(SUBJECT, "waves"))!;
    expect(await stats.getDeckProgress(student, await deck())).toEqual({
      started: false,
      learned: 0,
      due: 0,
      total: 5,
    });

    await rate(id, cardIds[0], "got_it");
    await rate(id, cardIds[1], "almost");
    await rate(id, cardIds[2], "forgot", now - 48 * HOUR);
    await rate(id, cardIds[3], "got_it", now - 96 * HOUR);
    await rate(id, cardIds[3], "forgot", now - 24 * HOUR);
    const row = await Progress.findOne({ cardId: cardIds[3] }).lean<{ lastRating: string } | null>();
    expect(row?.lastRating).toBe("forgot");
    expect(await stats.getDeckProgress(student, await deck(), new Date(now))).toEqual({
      started: true,
      learned: 2,
      due: 2,
      total: 5,
    });

    await editCards(id, (cards) => cards.filter((card) => card.id !== cardIds[1]));
    expect(await stats.getDeckProgress(student, await deck(), new Date(now))).toMatchObject({
      learned: 1,
      total: 4,
    });
  });

  it("judges rows saved before lastRating by their interval", async () => {
    const { id, cardIds } = await makeDeck(2);
    await rate(id, cardIds[0], "got_it");
    await rate(id, cardIds[1], "forgot");
    await Progress.updateMany({ userId: student }, { $unset: { lastRating: 1 } });
    const progressNow = await stats.getDeckProgress(
      student,
      (await pub.findLiveDeck(SUBJECT, "waves"))!,
    );
    expect(progressNow.learned).toBe(1);
  });

  it("gives each started deck of a subject its progress, by slug", async () => {
    const waves = await makeDeck(3);
    await makeDeck(2, "Optics");
    await rate(waves.id, waves.cardIds[0], "got_it");
    const decks = await pub.findLiveCardIds(SUBJECT);
    expect(decks).toHaveLength(2);
    expect(await stats.getSubjectProgress(student, decks)).toEqual({
      waves: { started: true, learned: 1, due: 0, total: 3 },
    });
    expect(await stats.getSubjectProgress(student, [])).toEqual({});
  });

  it("stays fast for a student with 10,000 progress rows", async () => {
    const { id, cardIds } = await makeDeck(200);
    const optics = await makeDeck(200, "Optics");
    const row = (deckId: unknown, cardId: string, i: number) => ({
      userId: new mongoose.Types.ObjectId(student),
      deckId,
      cardId,
      due: new Date(now + (i % 30) * 24 * HOUR),
      lastReview: new Date(now - 24 * HOUR),
      interval: (i % 5) + 1,
      stability: 3,
      difficulty: 5,
      reps: 1,
      lapses: 0,
      state: 2,
      lastRating: i % 4 === 0 ? "forgot" : "got_it",
    });
    // Rows in 48 other decks, plus every card of the two decks here.
    const other = Array.from({ length: 9600 }, (_, i) =>
      row(new mongoose.Types.ObjectId(), `c${i}`, i),
    );
    await Progress.insertMany(
      [
        ...other,
        ...cardIds.map((cardId, i) => row(new mongoose.Types.ObjectId(id), cardId, i)),
        ...optics.cardIds.map((cardId, i) => row(new mongoose.Types.ObjectId(optics.id), cardId, i)),
      ],
      { lean: true },
    );
    const deck = (await pub.findLiveDeck(SUBJECT, "waves"))!;
    const decks = await pub.findLiveCardIds(SUBJECT);
    await stats.getDeckProgress(student, deck); // warm up

    const time = async (fn: () => Promise<unknown>) => {
      const start = performance.now();
      await fn();
      return performance.now() - start;
    };
    expect(await stats.getDeckProgress(student, deck, new Date(now))).toMatchObject({
      learned: 150,
      total: 200,
    });
    const deckMs = await time(() => stats.getDeckProgress(student, deck));
    const subjectMs = await time(() => stats.getSubjectProgress(student, decks));
    console.info(`10,000 rows: deck ${deckMs.toFixed(1)} ms, subject ${subjectMs.toFixed(1)} ms`);
    expect(deckMs).toBeLessThan(100);
    expect(subjectMs).toBeLessThan(100);

    const plan = await Progress.find({ deckId: { $in: decks.map((d) => d.id) }, userId: student })
      .explain("executionStats");
    const { executionStats } = plan as unknown as { executionStats: { totalDocsExamined: number } };
    expect(executionStats.totalDocsExamined).toBe(400);
  });
});
