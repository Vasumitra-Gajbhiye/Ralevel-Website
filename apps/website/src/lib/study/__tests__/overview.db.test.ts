// My study: the overview and the goal API, against the local test Mongo
// (docker, port 27028). Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/study --no-file-parallelism
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Rating } from "@/lib/flashcards/session";

const enabled = process.env.RUN_DB_TESTS === "1";
const PHYSICS = "study-overview-physics";
const CHEMISTRY = "study-overview-chemistry";
const NAMES = new Map([
  [PHYSICS, "Physics"],
  [CHEMISTRY, "Chemistry"],
]);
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

describe.skipIf(!enabled)("My study (test database)", () => {
  let service: typeof import("@/lib/flashcards/service");
  let progress: typeof import("@/lib/flashcards/progress");
  let stats: typeof import("@/lib/flashcards/stats");
  let goalApi: typeof import("@/app/api/study/goal/route");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Progress: typeof import("@/models/flashcardProgress").default;
  let Settings: typeof import("@/models/studySettings").default;
  let Subject: typeof import("@/models/resources2Data").default;

  let student: string;
  let now: number;

  const makeDeck = async (subject: string, title: string, count: number) => {
    const { id, cardIds } = await service.createDeck(
      {
        subject,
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
    const { revision } = await service.getDeck(id);
    await service.runDeckAction(id, { action: "publish", revision, note: "" }, HEAD);
    return { id, cardIds };
  };
  /** Rates cards of one deck at `at`. */
  const rate = (
    deck: { id: string; cardIds: string[] },
    ratings: Rating[],
    at = now,
  ) =>
    progress.saveReviews(
      student,
      ratings.map((rating, i) => ({ deckId: deck.id, cardId: deck.cardIds[i], rating, at })),
      new Date(at),
    );
  const putGoal = (body: unknown, origin = "http://localhost") =>
    goalApi.PUT(
      new Request("http://localhost/api/study/goal", {
        method: "PUT",
        headers: { host: "localhost", origin, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  const savedSettings = () =>
    Settings.findOne({ userId: student }, { _id: 0, dailyGoal: 1, timeZone: 1 }).lean();

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    service = await import("@/lib/flashcards/service");
    progress = await import("@/lib/flashcards/progress");
    stats = await import("@/lib/flashcards/stats");
    goalApi = await import("@/app/api/study/goal/route");
    Deck = (await import("@/models/flashcardDeck")).default;
    Progress = (await import("@/models/flashcardProgress")).default;
    Settings = (await import("@/models/studySettings")).default;
    Subject = (await import("@/models/resources2Data")).default;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck.init(), Progress.init(), Settings.init()]);
    await Subject.collection.deleteMany({ slug: { $in: [...NAMES.keys()] } });
    await Subject.collection.insertMany(
      [...NAMES].map(([slug, subject]) => ({ slug, subject })),
    );
  });

  beforeEach(async () => {
    await Promise.all([
      Deck.deleteMany({ subject: { $in: [PHYSICS, CHEMISTRY] } }),
      Progress.deleteMany({}),
      Settings.deleteMany({}),
    ]);
    student = new mongoose.Types.ObjectId().toString();
    now = Date.now();
    session.current = { userId: "clerk_student", userData: { id: student } };
  });

  afterAll(async () => {
    await Deck?.deleteMany({ subject: { $in: [PHYSICS, CHEMISTRY] } });
    await Promise.all([Progress?.deleteMany({}), Settings?.deleteMany({})]);
    await Subject?.collection.deleteMany({ slug: { $in: [...NAMES.keys()] } });
    await mongoose.disconnect();
  });

  it("is empty before anything is studied", async () => {
    await makeDeck(PHYSICS, "Waves", 3);
    expect(await stats.getStudyOverview(student, NAMES)).toEqual({ decks: [], subjects: [] });
  });

  it("groups by deck and subject, latest review first", async () => {
    const waves = await makeDeck(PHYSICS, "Waves", 4);
    const optics = await makeDeck(PHYSICS, "Optics", 3);
    const bonding = await makeDeck(CHEMISTRY, "Bonding", 5);
    const kinetics = await makeDeck(CHEMISTRY, "Kinetics", 2);
    await rate(waves, ["got_it", "almost", "forgot"], now - 3 * HOUR);
    await rate(bonding, ["got_it"], now - 2 * HOUR);
    await rate(optics, ["forgot", "forgot"], now - HOUR);
    await rate(kinetics, ["almost", "got_it"], now);
    // Another student's progress never shows.
    await progress.saveReviews(
      new mongoose.Types.ObjectId().toString(),
      [{ deckId: waves.id, cardId: waves.cardIds[3], rating: "got_it", at: now }],
      new Date(now),
    );

    const { decks, subjects } = await stats.getStudyOverview(student, NAMES);
    expect(decks.map((deck) => [deck.title, deck.learned, deck.total])).toEqual([
      ["Kinetics", 2, 2],
      ["Optics", 0, 3],
      ["Bonding", 1, 5],
      ["Waves", 2, 4],
    ]);
    expect(decks[0]).toMatchObject({
      subject: CHEMISTRY,
      subjectName: "Chemistry",
      slug: expect.any(String),
    });
    expect(subjects).toEqual([
      { slug: CHEMISTRY, name: "Chemistry", decks: 2, learned: 3 },
      { slug: PHYSICS, name: "Physics", decks: 2, learned: 2 },
    ]);
  });

  it("leaves out unpublished decks and subjects without a page", async () => {
    const waves = await makeDeck(PHYSICS, "Waves", 2);
    const optics = await makeDeck(PHYSICS, "Optics", 2);
    const bonding = await makeDeck(CHEMISTRY, "Bonding", 2);
    await rate(waves, ["got_it"]);
    await rate(optics, ["got_it"]);
    await rate(bonding, ["got_it"]);
    const { revision } = await service.getDeck(optics.id);
    await service.runDeckAction(optics.id, { action: "unpublish", revision, note: "" }, HEAD);

    const { decks, subjects } = await stats.getStudyOverview(
      student,
      new Map([[PHYSICS, "Physics"]]),
    );
    expect(decks.map((deck) => deck.title)).toEqual(["Waves"]);
    expect(subjects).toEqual([{ slug: PHYSICS, name: "Physics", decks: 1, learned: 1 }]);
  });

  it("caps learned at the live card count", async () => {
    const waves = await makeDeck(PHYSICS, "Waves", 3);
    await rate(waves, ["got_it", "got_it", "got_it"]);
    // A card taken out of the live deck keeps its progress row.
    await Deck.updateOne({ _id: waves.id }, { $set: { "live.cardCount": 2 } });
    const { decks } = await stats.getStudyOverview(student, NAMES);
    expect(decks[0]).toMatchObject({ learned: 2, total: 2 });
  });

  it("counts old rows without lastRating by their interval", async () => {
    const waves = await makeDeck(PHYSICS, "Waves", 2);
    await rate(waves, ["got_it", "forgot"]);
    await Progress.updateMany({ userId: student }, { $unset: { lastRating: 1 } });
    const { decks } = await stats.getStudyOverview(student, NAMES);
    expect(decks[0].learned).toBe(1);
  });

  it("changes the goal to one of the four choices only", async () => {
    session.current = null;
    expect((await putGoal({ goal: 50 })).status).toBe(401);
    session.current = { userId: "clerk_student", userData: { id: student } };

    expect((await putGoal({ goal: 50 }, "https://evil.example")).status).toBe(403);
    for (const goal of [0, 25, 200, "50"]) expect((await putGoal({ goal })).status).toBe(400);
    expect(await savedSettings()).toBeNull();

    const res = await putGoal({ goal: 50, timeZone: "Nope/Nope" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ goal: 50 });
    expect(await savedSettings()).toEqual({ dailyGoal: 50, timeZone: "UTC" });

    expect((await putGoal({ goal: 100, timeZone: "Asia/Tokyo" })).status).toBe(200);
    expect(await savedSettings()).toEqual({ dailyGoal: 100, timeZone: "Asia/Tokyo" });
    // A bad time zone later keeps the saved one.
    expect((await putGoal({ goal: 10, timeZone: "Mars/Olympus" })).status).toBe(200);
    expect(await savedSettings()).toEqual({ dailyGoal: 10, timeZone: "Asia/Tokyo" });
    expect(await Settings.countDocuments({ userId: student })).toBe(1);
  });

  it("stays fast for a student with 10,000 progress rows", async () => {
    const decks = await Promise.all(
      Array.from({ length: 25 }, (_, i) => makeDeck(i % 2 ? PHYSICS : CHEMISTRY, `Deck ${i}`, 400)),
    );
    const userId = new mongoose.Types.ObjectId(student);
    await Progress.insertMany(
      decks.flatMap((deck, d) =>
        deck.cardIds.map((cardId, i) => ({
          userId,
          deckId: new mongoose.Types.ObjectId(deck.id),
          cardId,
          due: new Date(now + (i % 30) * 24 * HOUR),
          lastReview: new Date(now - (d * 400 + i) * 1000),
          interval: (i % 5) + 1,
          stability: 3,
          difficulty: 5,
          reps: 1,
          lapses: 0,
          state: 2,
          lastRating: i % 4 === 0 ? "forgot" : "got_it",
        })),
      ),
      { lean: true },
    );
    expect(await Progress.countDocuments({ userId })).toBe(10_000);
    await stats.getStudyOverview(student, NAMES); // warm up

    const start = performance.now();
    const overview = await stats.getStudyOverview(student, NAMES);
    const ms = performance.now() - start;
    console.info(`10,000 rows: My study overview ${ms.toFixed(1)} ms`);
    expect(overview.decks).toHaveLength(25);
    expect(overview.decks[0].title).toBe("Deck 0");
    expect(overview.decks.every((deck) => deck.learned === 300)).toBe(true);
    expect(ms).toBeLessThan(150);

    const plan = (await Progress.aggregate([
      { $match: { userId } },
      { $group: { _id: "$deckId", n: { $sum: 1 } } },
    ]).explain("executionStats")) as unknown as Record<string, unknown>;
    expect(JSON.stringify(plan)).toContain("userId_1_due_1");
  });
});
