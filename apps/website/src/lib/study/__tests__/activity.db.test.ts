// Streak and goal counting against the local test Mongo (docker, port 27028). Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/study --no-file-parallelism
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Rating } from "@/lib/flashcards/session";

const enabled = process.env.RUN_DB_TESTS === "1";
const SUBJECT = "study-activity-physics";
const HOUR = 60 * 60 * 1000;

const { session } = vi.hoisted(() => ({
  session: { current: null as unknown },
}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/getAuthSession", () => ({
  getAuthSession: async () => session.current,
}));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: vi.fn() }));
vi.mock("@/lib/data/resources-homepage", () => ({
  getCachedResourceSubjects: vi.fn(),
}));

const HEAD = {
  userId: "maeve",
  name: "Maeve",
  canPublish: true,
  via: "web" as const,
};

describe.skipIf(!enabled)("Study activity (test database)", () => {
  let service: typeof import("@/lib/flashcards/service");
  let progress: typeof import("@/lib/flashcards/progress");
  let activity: typeof import("../activity");
  let reviews: typeof import("@/app/api/flashcards/reviews/route");
  let todayApi: typeof import("@/app/api/study/today/route");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Progress: typeof import("@/models/flashcardProgress").default;
  let Activity: typeof import("@/models/studyActivity").default;
  let Settings: typeof import("@/models/studySettings").default;
  let Subject: typeof import("@/models/resources2Data").default;

  let student: string;
  let now: number;
  let deck: { id: string; cardIds: string[] };

  const makeDeck = async (count: number) => {
    const { id, cardIds } = await service.createDeck(
      {
        subject: SUBJECT,
        title: "Waves",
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
    const { revision } = await service.getDeck(id);
    await service.runDeckAction(id, { action: "publish", revision, note: "" }, HEAD);
    return { id, cardIds };
  };
  const review = (cardId: string, rating: Rating = "got_it", at = now) => ({
    deckId: deck.id,
    cardId,
    rating,
    at,
  });
  const post = (body: unknown) =>
    reviews.POST(
      new Request("http://localhost/api/flashcards/reviews", {
        method: "POST",
        headers: {
          host: "localhost",
          origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
  /** What the reviews route does, at a chosen time. */
  const save = async (batch: ReturnType<typeof review>[], at = now, timeZone = "UTC") =>
    activity.recordActivity(
      student,
      "cards",
      await progress.saveReviews(student, batch, new Date(at)),
      timeZone,
    );
  const days = async () =>
    Object.fromEntries(
      (
        await Activity.find({ userId: student }).lean<
          { day: string; counts: { cards: number } }[]
        >()
      ).map((row) => [row.day, row.counts.cards]),
    );

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    service = await import("@/lib/flashcards/service");
    progress = await import("@/lib/flashcards/progress");
    activity = await import("../activity");
    reviews = await import("@/app/api/flashcards/reviews/route");
    todayApi = await import("@/app/api/study/today/route");
    Deck = (await import("@/models/flashcardDeck")).default;
    Progress = (await import("@/models/flashcardProgress")).default;
    Activity = (await import("@/models/studyActivity")).default;
    Settings = (await import("@/models/studySettings")).default;
    Subject = (await import("@/models/resources2Data")).default;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck.init(), Progress.init(), Activity.init(), Settings.init()]);
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({
      slug: SUBJECT,
      subject: "Test activity",
    });
  });

  beforeEach(async () => {
    await Promise.all([
      Deck.deleteMany({ subject: SUBJECT }),
      Progress.deleteMany({}),
      Activity.deleteMany({}),
      Settings.deleteMany({}),
    ]);
    student = new mongoose.Types.ObjectId().toString();
    now = Date.now();
    session.current = { userId: "clerk_student", userData: { id: student } };
    deck = await makeDeck(6);
  });

  afterAll(async () => {
    await Deck?.deleteMany({ subject: SUBJECT });
    await Promise.all([
      Progress?.deleteMany({}),
      Activity?.deleteMany({}),
      Settings?.deleteMany({}),
    ]);
    await Subject?.collection.deleteOne({ slug: SUBJECT });
    await mongoose.disconnect();
  });

  it("counts each rating on its own local day, across midnight", async () => {
    // 23:50 and 00:10 in India, on either side of midnight.
    const before = Date.parse("2026-12-21T18:20:00Z");
    const after = Date.parse("2026-12-21T18:40:00Z");
    await save(
      [review(deck.cardIds[0], "got_it", before), review(deck.cardIds[1], "got_it", after)],
      after,
      "Asia/Kolkata",
    );
    expect(await days()).toEqual({ "2026-12-21": 1, "2026-12-22": 1 });
  });

  it("adds nothing for a retried batch or a repeat on the same day", async () => {
    const batch = [review(deck.cardIds[0]), review(deck.cardIds[1])];
    await save(batch);
    await save(batch);
    await save([review(deck.cardIds[0], "got_it", now + HOUR)], now + HOUR);
    expect(Object.values(await days())).toEqual([2]);
  });

  it("counts once when two tabs save the same ratings at once", async () => {
    const batch = deck.cardIds.slice(0, 3).map((cardId) => review(cardId));
    await Promise.all([save(batch), save(batch), save(batch)]);
    expect(Object.values(await days())).toEqual([3]);

    // Updates racing too, three days later.
    const later = now + 72 * HOUR;
    const again = deck.cardIds.slice(0, 3).map((cardId) => review(cardId, "got_it", later));
    await Promise.all([save(again, later), save(again, later)]);
    expect(Object.values(await days()).reduce((a, b) => a + b)).toBe(6);
  });

  it("saves a real browser time zone and refuses a bad one", async () => {
    const zone = async () =>
      (
        await Settings.findOne({ userId: student }).lean<{
          timeZone: string;
        } | null>()
      )?.timeZone;
    expect(
      (
        await post({
          reviews: [review(deck.cardIds[0])],
          timeZone: "Mars/Olympus",
        })
      ).status,
    ).toBe(200);
    expect(await zone()).toBeUndefined();
    expect(Object.keys(await days())).toEqual([new Date(now).toISOString().slice(0, 10)]);

    expect(
      (
        await post({
          reviews: [review(deck.cardIds[1])],
          timeZone: "Asia/Tokyo",
        })
      ).status,
    ).toBe(200);
    expect(await zone()).toBe("Asia/Tokyo");
    expect(
      (
        await post({
          reviews: [review(deck.cardIds[2])],
          timeZone: "Nope/Nope",
        })
      ).status,
    ).toBe(200);
    expect(await zone()).toBe("Asia/Tokyo");
    expect(
      (
        await post({
          reviews: [review(deck.cardIds[2])],
          timeZone: "x".repeat(65),
        })
      ).status,
    ).toBe(400);
  });

  it("still saves progress when counting activity fails", async () => {
    const spy = vi.spyOn(Activity, "bulkWrite").mockRejectedValueOnce(new Error("down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post({ reviews: [review(deck.cardIds[0])] })).status).toBe(200);
    expect(spy).toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("Recording study activity failed:", expect.any(Error));
    expect(await Progress.countDocuments({ userId: student })).toBe(1);
    expect(await Activity.countDocuments({ userId: student })).toBe(0);
    spy.mockRestore();
    log.mockRestore();
  });

  it("reports the streak, goal and what's due today", async () => {
    session.current = null;
    expect((await todayApi.GET()).status).toBe(401);
    session.current = { userId: "clerk_student", userData: { id: student } };

    const empty = await (await todayApi.GET()).json();
    expect(empty).toEqual({
      streak: 0,
      studiedToday: false,
      goal: 20,
      doneToday: 0,
      dueNow: 0,
      nextDue: null,
    });

    // Two earlier days, then today: forgot one card two days ago, so it's due.
    const userId = new mongoose.Types.ObjectId(student);
    const day = (offset: number) => new Date(now - offset * 24 * HOUR).toISOString().slice(0, 10);
    await Activity.insertMany([
      { userId, day: day(1), counts: { cards: 5 }, updatedAt: new Date() },
      { userId, day: day(2), counts: { cards: 5 }, updatedAt: new Date() },
    ]);
    await progress.saveReviews(
      student,
      [review(deck.cardIds[5], "forgot", now - 20 * HOUR)],
      new Date(now - 20 * HOUR),
    );
    expect(
      (
        await post({
          reviews: [review(deck.cardIds[0]), review(deck.cardIds[1])],
          timeZone: "UTC",
        })
      ).status,
    ).toBe(200);

    const today = await (await todayApi.GET()).json();
    expect(today).toMatchObject({
      streak: 3,
      studiedToday: true,
      goal: 20,
      doneToday: 2,
      dueNow: 1,
    });
    expect(Date.parse(today.nextDue)).toBeGreaterThan(now + 24 * HOUR);
  });

  it("reads the streak fast with 1000 study days", async () => {
    const userId = new mongoose.Types.ObjectId(student);
    await Activity.insertMany(
      Array.from({ length: 1200 }, (_, i) => ({
        userId,
        day: new Date(now - i * 24 * HOUR).toISOString().slice(0, 10),
        counts: { cards: 1 },
        updatedAt: new Date(),
      })),
    );
    await activity.getToday(student); // warm up
    const start = performance.now();
    const today = await activity.getToday(student);
    const ms = performance.now() - start;
    console.info(`1,200 study days: today ${ms.toFixed(1)} ms`);
    expect(today.streak).toBe(1000);
    expect(ms).toBeLessThan(100);

    const plan = (await Activity.find({ userId }, { _id: 0, day: 1 })
      .sort({ day: -1 })
      .limit(1000)
      .explain("executionStats")) as unknown as {
      executionStats: { totalDocsExamined: number };
    };
    expect(plan.executionStats.totalDocsExamined).toBe(0);
  });
});
