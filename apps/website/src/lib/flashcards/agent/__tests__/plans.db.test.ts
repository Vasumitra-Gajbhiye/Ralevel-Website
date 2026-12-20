// Plans, leases, limits and pausing, against the local test Mongo (docker, port
// 27028). Opt-in, see ../../__tests__/decks.db.test.ts:
//   RUN_DB_TESTS=1 pnpm exec vitest run --no-file-parallelism src/lib/flashcards
import type { Role } from "@/lib/roles";
import { cardInputSchema } from "@/lib/validation/flashcards";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const TEST_MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
const enabled = process.env.RUN_DB_TESTS === "1";
const SUBJECT = "fc-test-physics";

const { session } = vi.hoisted(() => ({ session: { current: null as unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/csrf", () => ({ enforceSameOrigin: () => null }));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => session.current }));
vi.mock("@/lib/data-cache", () => ({ revalidateDataTags: vi.fn(), cachedQuery: vi.fn() }));
vi.mock("@/models/adminPageAccess", () => ({
  default: { findOne: () => ({ lean: () => Promise.resolve(null) }) },
}));

const staff = { userId: "aisha", name: "Aisha", canPublish: false, via: "web" as const };
const head = { userId: "maeve", name: "Maeve", canPublish: true, via: "web" as const };
const SYLLABUS = { subject: SUBJECT, board: "CAIE", level: "AS", code: "9702" } as const;

/** `sizes` is the number of points in each topic. */
const outlineOf = (sizes: number[]) => ({
  ...SYLLABUS,
  years: "2025-2027",
  sourceUrl: "https://www.cambridgeinternational.org/Images/664565-syllabus.pdf",
  topics: sizes.map((size, t) => ({
    id: `${t + 1}`,
    title: `Topic ${"ABCDEFGHIJKLMNOP"[t]}`,
    points: Array.from({ length: size }, (_, p) => ({ id: `${t + 1}.${p + 1}`, text: "learn it" })),
  })),
});

describe.skipIf(!enabled)("Working through plans (test database)", () => {
  let tasks: typeof import("../tasks");
  let plans: typeof import("../plans");
  let runs: typeof import("../runs");
  let outlines: typeof import("../outlines");
  let cards: typeof import("../cards");
  let service: typeof import("../../service");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Plan: typeof import("@/models/flashcardPlan").default;
  let Task: typeof import("@/models/flashcardTask").default;
  let Run: typeof import("@/models/flashcardRun").default;
  let Record: typeof import("@/models/flashcardCardRecord").default;
  let Subject: typeof import("@/models/resources2Data").default;
  let models: { init(): Promise<unknown>; deleteMany(filter: object): PromiseLike<unknown> }[];

  const addPlan = async (extra: object = {}) =>
    (await plans.createPlan(plans.planInputSchema.parse({ ...SYLLABUS, ...extra }), head)).id;
  const outline = async (sizes: number[], extra: object = {}) => {
    const input = z.object(outlines.outlineInput).parse({ ...outlineOf(sizes), ...extra });
    const { outlineId } = await outlines.submitOutline("run_x", input);
    await outlines.reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
    return outlineId;
  };
  /** A plan with an approved outline. */
  const ready = async (sizes: number[], cardsPerPoint = 2) => {
    await outline(sizes);
    return addPlan({ cardsPerPoint });
  };

  let serial = 0;
  /** Nonsense words, so no two questions look alike. */
  const word = () =>
    [...`${1000 + serial++}`].map((digit) => "bcdfghjklm"[Number(digit)] + "a").join("") + "x";
  const card = (point: string) => ({
    type: "basic",
    question: `Define ${word()} ${word()}`,
    answer: `SECRET ${word()}`,
    points: [point],
  });
  const send = (runId: string, taskId: string, list: object[]) =>
    tasks.addCardsForTask({ runId, taskId, cards: cards.newCardsInput.parse(list) });

  /**
   * Passes every card, as another run would. These tests are about writing;
   * checks.db.test.ts covers checking.
   */
  const passAll = async () => {
    for (const record of await Record.find().lean<{ _id: unknown; writes: { hash: string }[] }[]>()) {
      const check = { runId: "run_checker", hash: record.writes.at(-1)!.hash, passed: true };
      await Record.updateOne(
        { _id: record._id },
        { $set: { check: { ...check, verdicts: [], at: new Date() } } },
      );
    }
  };

  type WriteTask = Extract<Awaited<ReturnType<typeof tasks.nextTask>>, { task: "write" }>;
  const write = async (runId: string): Promise<WriteTask> => {
    await passAll();
    const task = await tasks.nextTask(runId);
    expect(task.task, JSON.stringify(task)).toBe("write");
    return task as WriteTask;
  };
  /** What a well-behaved run sends for a write task: the emptiest points first. */
  const batch = (task: WriteTask) => {
    const counts = new Map(
      task.points.filter((p) => !p.covered && !p.skipped).map((p) => [p.id, p.cards]),
    );
    return Array.from({ length: task.writeNow }, () => {
      const [id] = [...counts].sort((a, b) => a[1] - b[1])[0];
      counts.set(id, counts.get(id)! + 1);
      return card(id);
    });
  };
  const reasons = async (runId: string) => {
    const task = await tasks.nextTask(runId);
    expect(task.task).toBe("done");
    return (task as { reasons: string[] }).reasons.join(" ");
  };
  /** Runs like the routine does, until told it's done. */
  const work = async (runId: string) => {
    for (let i = 0; i < 20; i++) {
      await passAll();
      const task = await tasks.nextTask(runId);
      if (task.task !== "write") return task;
      await send(runId, task.taskId, batch(task));
    }
    throw new Error("The run never ended");
  };
  const expire = () => Task.updateMany({}, { $set: { leaseUntil: new Date(Date.now() - 1) } });

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_MONGODB_URI;
    tasks = await import("../tasks");
    plans = await import("../plans");
    runs = await import("../runs");
    outlines = await import("../outlines");
    cards = await import("../cards");
    service = await import("../../service");
    Deck = (await import("@/models/flashcardDeck")).default;
    Plan = (await import("@/models/flashcardPlan")).default;
    Task = (await import("@/models/flashcardTask")).default;
    Run = (await import("@/models/flashcardRun")).default;
    Record = (await import("@/models/flashcardCardRecord")).default;
    const Outline = (await import("@/models/flashcardOutline")).default;
    const Control = (await import("@/models/flashcardAgentControl")).default;
    Subject = (await import("@/models/resources2Data")).default;
    models = [Deck, Plan, Task, Run, Record, Outline, Control];
    await (await import("@/lib/mongodb")).default();
    await Promise.all(models.map((model) => model.init()));
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({ slug: SUBJECT, subject: "Test physics" });
  });

  const clear = () => Promise.all(models.map((model) => model.deleteMany({})));
  beforeEach(async () => {
    vi.restoreAllMocks();
    await clear();
  });
  afterAll(async () => {
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await clear();
    await (await import("mongoose")).default.disconnect();
  });

  /* --------------------------------- Plans --------------------------------- */

  it("lets only owners and admins add, pause and resume", async () => {
    const add = await import("@/app/api/admin/flashcards/plans/route");
    const change = await import("@/app/api/admin/flashcards/plans/[id]/route");
    const pause = await import("@/app/api/admin/flashcards/pause/route");
    const as = (role: Role) => {
      session.current = {
        userId: "clerk_x",
        user: { email: "x@test.dev", name: "Xan", image: null },
        userData: { id: "x", roles: [role], isOwner: false },
      };
    };
    const req = (body: object) =>
      new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
    const all = async (id: string) => [
      (await add.POST(req({ ...SYLLABUS, code: "9703" }))).status,
      (await change.PATCH(req({ active: false }), { params: Promise.resolve({ id }) })).status,
      (await pause.POST(req({ paused: true }))).status,
    ];

    as("admin");
    const res = await add.POST(req({ ...SYLLABUS, code: " 9702 " }));
    expect(res.status).toBe(201);
    const { id } = await res.json();
    expect(await Plan.findById(id).lean()).toMatchObject({
      code: "9702",
      cardsPerPoint: 2,
      active: true,
      createdBy: { userId: "x" },
    });
    for (const role of ["resource_staff", "resource_dep_head"] as const) {
      as(role);
      expect(await all(id), role).toEqual([403, 403, 403]);
    }
    expect((await runs.getControl()).paused).toBe(false);

    as("owner");
    expect((await add.POST(req(SYLLABUS))).status).toBe(409);
    expect((await add.POST(req({ ...SYLLABUS, cardsPerPoint: 6 }))).status).toBe(400);
    expect((await add.POST(req({ ...SYLLABUS, subject: "nope" }))).status).toBe(400);
    expect(await all(id)).toEqual([201, 200, 200]);
    expect(await all("nope")).toEqual([409, 404, 200]);
    expect(await runs.getControl()).toMatchObject({ paused: true, pausedBy: "Xan" });
    expect((await plans.listPlans()).map(({ code, active }) => [code, active])).toEqual([
      ["9702", false],
      ["9703", true],
    ]);
  });

  /* -------------------------------- Writing -------------------------------- */

  it("writes a whole topic and shows its progress", async () => {
    const planId = await ready([3, 1]);
    const runId = await runs.startRun();
    const first = await write(runId);
    expect(first).toMatchObject({
      topic: { id: "1", title: "Topic A" },
      deckId: null,
      writeNow: 6,
      cardsLeftOnTopic: 6,
      existingQuestions: [],
    });
    expect(await Deck.countDocuments()).toBe(0);

    const half = await send(runId, first.taskId, batch(first).slice(0, 4));
    expect(half).toMatchObject({ cardsLeftOnTopic: 2, pointsWithoutCards: [] });
    const deck = await Deck.findById(half.deckId).lean<{ duet: object; live: unknown }>();
    expect(deck).toMatchObject({ title: "Topic A", board: "CAIE", level: "AS", status: "draft" });
    expect(deck!.duet).toEqual({ planId, topicId: "1" });

    // The same topic comes back, with questions but no answers.
    const again = await write(runId);
    expect(again).toMatchObject({ taskId: first.taskId, deckId: half.deckId, writeNow: 2 });
    expect(again.existingQuestions).toHaveLength(4);
    expect(JSON.stringify(again)).not.toContain("SECRET");
    expect((await Run.findById(runId).lean<{ seenDecks: string[] }>())!.seenDecks).toEqual([]);

    expect((await work(runId)).task).toBe("done");
    // Every card was checked, so both went to a person.
    expect(await Deck.countDocuments({ status: "in_review", live: null })).toBe(2);
    expect(await Task.countDocuments({ state: "done" })).toBe(2);
    expect(await plans.listPlans()).toMatchObject([
      { outline: "approved", topicsDone: 2, topicCount: 2, cardsWritten: 8 },
    ]);
    // A finished topic stays finished, even if staff remove cards from it.
    await Deck.updateOne({ _id: half.deckId }, { $set: { cards: [], cardCount: 0 } });
    expect(await reasons(runId)).toMatch(/Every topic/);
  });

  it("doesn't finish while a point has no card", async () => {
    await ready([3], 1);
    const runId = await runs.startRun();
    const { taskId } = await write(runId);
    const result = await send(runId, taskId, [card("1.1"), card("1.1"), card("1.1")]);
    expect(result).toMatchObject({ cardsLeftOnTopic: 2, pointsWithoutCards: ["1.2", "1.3"] });
    await expect(send(runId, taskId, [1, 2, 3].map(() => card("1.2")))).rejects.toThrow(/2 at most/);
    await send(runId, taskId, [{ ...card("1.2"), points: ["1.2", "1.3"] }]);
    await expect(send(runId, taskId, [card("1.2")])).rejects.toThrow(/has all its cards/);
    expect(await reasons(runId)).toMatch(/a different run/);
  });

  it("takes points as covered or skipped, with checks", async () => {
    await ready([3]);
    const runId = await runs.startRun();
    const staffDeck = async (title: string, board: "" | "AQA") =>
      (
        await service.createDeck(
          {
            subject: SUBJECT,
            title,
            description: "",
            board,
            level: "",
            topic: "",
            source: "manual",
            cards: [cardInputSchema.parse({ type: "basic", question: `${title}?`, answer: "SECRET" })],
          },
          staff,
        )
      ).cardIds[0];
    const usable = await staffDeck("Topic A basics", "");
    const otherBoard = await staffDeck("Topic A for AQA", "AQA");

    const task = await write(runId);
    expect(task.existingQuestions).toEqual([{ cardId: usable, question: "Topic A basics?" }]);
    const finish = (extra: object) =>
      tasks.finishTask({
        runId,
        taskId: task.taskId,
        ...z.object(tasks.finishInput).parse(extra),
      });
    await expect(finish({ covered: [{ pointId: "2.1", cardId: usable }] })).rejects.toThrow(/Not in this topic/);
    for (const cardId of ["gone", otherBoard]) {
      await expect(finish({ covered: [{ pointId: "1.1", cardId }] })).rejects.toThrow(/No CAIE/);
    }
    await expect(
      finish({
        covered: [{ pointId: "1.1", cardId: usable }],
        skipped: [{ pointId: "1.1", reason: "x" }],
      }),
    ).rejects.toThrow(/twice/);
    expect(() => z.object(tasks.finishInput).parse({ skipped: [{ pointId: "1.1", reason: "" }] })).toThrow(/why/);

    expect(await finish({ covered: [{ pointId: "1.1", cardId: usable }] })).toMatchObject({
      finished: false,
      cardsLeftOnTopic: 4,
      pointsWithoutCards: ["1.2", "1.3"],
    });
    expect((await write(runId)).points[0]).toMatchObject({ id: "1.1", covered: true });
    await send(runId, task.taskId, [card("1.2")]);
    expect(
      await finish({
        skipped: [
          { pointId: "1.2", reason: "One card says it all" },
          { pointId: "1.3", reason: "A practical skill" },
        ],
      }),
    ).toMatchObject({ finished: true });
    // Repeating it is harmless.
    expect(await finish({})).toMatchObject({ finished: true });
    expect(await Task.findById(task.taskId).lean()).toMatchObject({
      state: "done",
      covered: [{ pointId: "1.1" }],
      skipped: [{ pointId: "1.2" }, { pointId: "1.3" }],
    });
  });

  it("refuses points from another topic, and saves nothing for a bad batch", async () => {
    await ready([2, 2]);
    const runId = await runs.startRun();
    const { taskId } = await write(runId);
    await expect(send(runId, taskId, [card("1.1"), card("2.1")])).rejects.toThrow(
      /Card 2, points: 2\.1 isn't in the topic Topic A/,
    );
    expect(await Deck.countDocuments()).toBe(0);
    expect(await Run.findById(runId).lean()).toMatchObject({ cardsWritten: 0 });
  });

  it("shows questions from elsewhere on the topic, and recent reviewer notes", async () => {
    const outlineId = await outline([1]);
    const { deckId } = await cards.createDeckForAgent({
      outlineId,
      topicId: "1",
      title: "Odds and ends",
      description: "",
    });
    await Deck.updateOne({ _id: deckId }, { $set: { topic: "" } });
    const own = card("1.1");
    await cards.addCardsForAgent({
      runId: "run_x",
      deckId,
      outlineId,
      cards: cards.newCardsInput.parse([own]),
    });
    await service.runDeckAction(deckId, { action: "submit", revision: 1, note: "" }, staff);
    const note = "Shorter answers please";
    await service.runDeckAction(deckId, { action: "request_changes", revision: 2, note }, head);

    await addPlan();
    const task = await write(await runs.startRun());
    expect(task.existingQuestions.map(({ question }) => question)).toEqual([own.question]);
    expect(task.reviewerNotes).toEqual([note]);
    expect(JSON.stringify(task)).not.toMatch(/SECRET|Maeve/);
  });

  /* --------------------------------- Leases -------------------------------- */

  it("never gives one topic to two runs", async () => {
    await ready(Array.from({ length: 7 }, () => 2));
    const ids = await Promise.all(Array.from({ length: 10 }, () => runs.startRun()));
    const given = await Promise.all(ids.map((id) => tasks.nextTask(id)));
    const topics = given.flatMap((task) => (task.task === "write" ? [task.topic.id] : []));
    expect(topics.sort()).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(given.filter((task) => task.task === "done")).toHaveLength(3);
    expect(await Task.countDocuments()).toBe(7);
  });

  it("hands an expired topic on, and refuses the old run's late save", async () => {
    await ready([2, 2]);
    const [old, next] = [await runs.startRun(), await runs.startRun()];
    const task = await write(old);
    await send(old, task.taskId, [card("1.1")]);
    expect((await write(next)).topic.id).toBe("2");
    await tasks.finishTask({
      runId: next,
      taskId: (await write(next)).taskId,
      covered: [],
      skipped: ["2.1", "2.2"].map((pointId) => ({ pointId, reason: "x" })),
      notes: "",
    });

    await expire();
    const taken = await write(next);
    expect(taken).toMatchObject({ taskId: task.taskId, cardsLeftOnTopic: 3 });
    await expect(send(old, task.taskId, [card("1.2")])).rejects.toThrow(/another run has taken it/);
    await expect(
      tasks.finishTask({ runId: old, taskId: task.taskId, covered: [], skipped: [], notes: "" }),
    ).rejects.toThrow(/another run has taken it/);
    expect(await Record.countDocuments()).toBe(1);
  });

  it("renews leases when the run calls anything", async () => {
    await ready([2]);
    const runId = await runs.startRun();
    const { taskId } = await write(runId);
    const soon = new Date(Date.now() + 60_000);
    await Task.updateOne({ _id: taskId }, { $set: { leaseUntil: soon } });
    await Run.updateOne({ _id: runId }, { $set: { lastSeenAt: new Date(Date.now() - 31_000) } });
    await runs.requireRun(runId);
    const { leaseUntil } = (await Task.findById(taskId).lean<{ leaseUntil: Date }>())!;
    expect(leaseUntil.getTime()).toBeGreaterThan(soon.getTime() + 40 * 60_000);
  });

  it("makes one deck when two first batches arrive at once", async () => {
    await ready([4]);
    const runId = await runs.startRun();
    const { taskId } = await write(runId);
    const results = await Promise.all([
      send(runId, taskId, [card("1.1")]),
      send(runId, taskId, [card("1.2")]),
      send(runId, taskId, [card("1.3")]),
    ]);
    expect(new Set(results.map(({ deckId }) => deckId)).size).toBe(1);
    expect(await Deck.find().lean()).toMatchObject([{ cardCount: 3 }]);
    expect(await Run.findById(runId).lean()).toMatchObject({ cardsWritten: 3 });
  });

  /* --------------------------------- Limits -------------------------------- */

  it("stops a run at 20 cards, and the next one carries on", async () => {
    await ready([6, 6]);
    const runId = await runs.startRun();
    await work(runId);
    expect(await Run.findById(runId).lean()).toMatchObject({ cardsWritten: 20 });
    expect(await reasons(runId)).toMatch(/written its 20 cards/);

    const next = await write(await runs.startRun());
    expect(next).toMatchObject({ topic: { id: "2" }, cardsLeftOnTopic: 4, writeNow: 4 });
  });

  it("counts the limit atomically, and gives it back when nothing was saved", async () => {
    await ready([20]);
    const runId = await runs.startRun();
    const { taskId } = await write(runId);
    await Run.updateOne({ _id: runId }, { $set: { cardsWritten: 17 } });
    expect((await write(runId)).writeNow).toBe(3);
    const two = (a: string, b: string) => send(runId, taskId, [card(a), card(b)]);
    const results = await Promise.allSettled([two("1.1", "1.2"), two("1.3", "1.4")]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    await expect(two("1.5", "1.6")).rejects.toThrow(/send 1 at most/);

    vi.spyOn(Deck, "updateOne").mockResolvedValue({ matchedCount: 0 } as never);
    await expect(send(runId, taskId, [card("1.7")])).rejects.toThrow(/Someone else/);
    expect(await Run.findById(runId).lean()).toMatchObject({ cardsWritten: 19 });
  });

  it("starts no topic while 10 decks wait, but finishes started ones", async () => {
    await ready(Array.from({ length: 13 }, () => 1));
    const writer = await runs.startRun();
    const started = await write(writer);
    await send(writer, started.taskId, [card("1.1")]);
    expect(await plans.countDecksWaiting()).toBe(0);
    await expire();

    const makeWaiting = async (n: number) => {
      const { id } = await service.createDeck(
        {
          subject: SUBJECT,
          title: `Chat ${n}`,
          description: "",
          board: "",
          level: "",
          topic: "",
          source: "ai",
          cards: [cardInputSchema.parse({ type: "basic", question: word(), answer: "A" })],
        },
        { userId: "agent:duet", name: "Claude Duet", canPublish: false, via: "mcp" },
      );
      await service.runDeckAction(id, { action: "submit", revision: 0, note: "" }, staff);
    };
    for (let n = 0; n < 9; n++) await makeWaiting(n);

    const runId = await runs.startRun();
    const task = await write(runId);
    expect(task.topic.id).toBe("1");
    await send(runId, task.taskId, [card("1.1")]);
    // Closing the topic makes its deck the tenth.
    expect(await reasons(runId)).toMatch(/10 or more Duet decks/);
    expect(await plans.countDecksWaiting()).toBe(10);

    const deck = await service.getDeck((await Deck.findOne({ title: "Topic A" }))!.id);
    await service.runDeckAction(deck.id, { action: "publish", revision: deck.revision, note: "" }, head);
    expect((await write(runId)).topic.id).toBe("2");
  });

  it("passes over a deck that's in review or was moved", async () => {
    await ready([2, 2]);
    const runId = await runs.startRun();
    const task = await write(runId);
    const { deckId } = await send(runId, task.taskId, [card("1.1")]);
    await service.runDeckAction(deckId, { action: "submit", revision: 1, note: "" }, staff);
    await expect(send(runId, task.taskId, [card("1.2")])).rejects.toThrow(/in review/);
    expect((await write(runId)).topic.id).toBe("2");

    await service.runDeckAction(deckId, { action: "request_changes", revision: 2, note: "x" }, head);
    await Deck.updateOne({ _id: deckId }, { $set: { board: "AQA" } });
    const other = await runs.startRun();
    await passAll();
    expect((await tasks.nextTask(other)).task).toBe("done");
    await Deck.updateOne({ _id: deckId }, { $set: { board: "CAIE" } });
    expect((await write(other)).topic.id).toBe("1");
  });

  /* ---------------------------- Pause and stop ----------------------------- */

  it("pauses everything, then carries on with half-written topics first", async () => {
    await ready([2, 2]);
    const [a, b] = [await runs.startRun(), await runs.startRun()];
    const task = await write(a);
    await send(a, task.taskId, [card("1.1")]);

    await runs.setPaused(true, "Xan", "Holiday");
    await runs.setPaused(true, "Xan", "Holiday");
    expect(await Task.countDocuments({ leaseUntil: { $gt: new Date() } })).toBe(0);
    expect(await reasons(a)).toMatch(/paused \("Holiday"\)/);
    await expect(runs.requireRun(a, { writes: true })).rejects.toThrow(/paused/);
    await runs.requireRun(a);

    await runs.setPaused(false, "Xan");
    await runs.setPaused(false, "Xan");
    expect(await write(b)).toMatchObject({ taskId: task.taskId, cardsLeftOnTopic: 3 });
  });

  it("lets a save under way finish, then tells the run to stop", async () => {
    await ready([2]);
    const runId = await runs.startRun();
    const { taskId } = await write(runId);
    const real = Deck.updateOne.bind(Deck);
    vi.spyOn(Deck, "updateOne").mockImplementationOnce(((...args: Parameters<typeof real>) =>
      runs.setPaused(true, "Xan").then(() => real(...args))) as never);
    const result = await send(runId, taskId, [card("1.1")]);
    expect(result.next).toMatch(/paused/);
    expect(await Deck.find().lean()).toMatchObject([{ cardCount: 1 }]);
    expect(await Task.countDocuments({ leaseUntil: { $gt: new Date() } })).toBe(0);
  });

  it("doesn't leave a lease behind when paused while taking a task", async () => {
    await ready([2]);
    const runId = await runs.startRun();
    const real = Task.findOneAndUpdate.bind(Task);
    vi.spyOn(Task, "findOneAndUpdate").mockImplementationOnce(((...args: Parameters<typeof real>) => ({
      lean: () => runs.setPaused(true, "Xan").then(() => real(...args).lean()),
    })) as never);
    expect(await reasons(runId)).toMatch(/paused/);
    expect(await Task.countDocuments({ leaseUntil: { $gt: new Date() } })).toBe(0);
  });

  it("pauses one plan and leaves the others", async () => {
    const first = await ready([2]);
    await outline([2], { code: "9703" });
    await addPlan({ code: "9703" });
    const runId = await runs.startRun();
    const task = await write(runId);
    await plans.setPlanActive(first, false);
    await expect(send(runId, task.taskId, [card("1.1")])).rejects.toThrow(/plan was paused/);
    const other = await write(runId);
    expect(other.taskId).not.toBe(task.taskId);
    await plans.setPlanActive(first, true);
    expect((await write(await runs.startRun())).taskId).toBe(task.taskId);
  });

  it("stops one run and frees its topic", async () => {
    await ready([2, 2]);
    const [a, b] = [await runs.startRun(), await runs.startRun()];
    const task = await write(a);
    await runs.stopRun(a, "Enough");
    await runs.stopRun(a, "Again");
    await expect(runs.requireRun(a)).rejects.toThrow(/was stopped/);
    expect(await Run.findById(a).lean()).toMatchObject({ stopReason: "Enough" });
    expect((await write(b)).taskId).toBe(task.taskId);
    await expect(runs.stopRun("run_aaaaaaaaaaaa", "")).rejects.toThrow(/doesn't exist/);
  });

  /* -------------------------------- Outlines ------------------------------- */

  it("asks for an outline, and writes nothing until it's approved", async () => {
    await addPlan();
    const [a, b] = [await runs.startRun(), await runs.startRun()];
    const [one, two] = await Promise.all([tasks.nextTask(a), tasks.nextTask(b)]);
    expect([one.task, two.task].sort()).toEqual(["done", "outline"]);
    const runId = one.task === "outline" ? a : b;
    expect(await tasks.nextTask(runId)).toMatchObject({ ...SYLLABUS, task: "outline", sentBack: null });

    const input = z.object(outlines.outlineInput).parse(outlineOf([1]));
    const { outlineId } = await tasks.submitOutlineForAgent(runId, input);
    expect(await Run.findById(runId).lean()).toMatchObject({ outlines: 1 });
    const fresh = await runs.startRun();
    expect(await reasons(fresh)).toMatch(/waiting for approval/);
    expect(await Task.countDocuments({ kind: "write" })).toBe(0);
    expect(await plans.listPlans()).toMatchObject([{ outline: "pending", topicCount: 0 }]);

    const note = "Point 1.2 is missing";
    await outlines.reviewOutline(outlineId, { action: "send_back", revision: 1, note }, head);
    expect(await reasons(runId)).toMatch(/its one outline/);
    expect(await tasks.nextTask(fresh)).toMatchObject({ task: "outline", sentBack: { note } });
    await tasks.submitOutlineForAgent(fresh, input);
    await outlines.reviewOutline(outlineId, { action: "approve", revision: 2, note: "" }, head);
    expect((await write(fresh)).outlineId).toBe(outlineId);
  });

  it("shows why an outline couldn't be made, and lets another run try", async () => {
    await addPlan();
    const runId = await runs.startRun();
    const { taskId } = (await tasks.nextTask(runId)) as { taskId: string };
    const notes = "The site refused the download";
    await tasks.finishTask({ runId, taskId, covered: [], skipped: [], notes });
    expect(await reasons(runId)).toMatch(/its one outline/);
    expect(await plans.listPlans()).toMatchObject([{ outline: null, note: notes }]);
    const next = await runs.startRun();
    expect((await tasks.nextTask(next)).task).toBe("outline");
    await tasks.submitOutlineForAgent(next, z.object(outlines.outlineInput).parse(outlineOf([1])));
    expect(await plans.listPlans()).toMatchObject([{ note: "" }]);
  });

  /* ------------------------------ Interruptions ----------------------------- */

  it("recovers wherever a run is cut off", async () => {
    await ready([2]);
    const lost = () => {
      throw new Error("connection lost");
    };
    /** Each starts as a fresh run, after the one before went quiet. */
    const cutOff = async (model: { [k: string]: unknown }, method: string) => {
      await expire();
      const runId = await runs.startRun();
      const task = await write(runId);
      const spy = vi.spyOn(model as never, method as never).mockImplementationOnce(lost as never);
      await expect(send(runId, task.taskId, [card("1.1")])).rejects.toThrow(/connection lost/);
      spy.mockRestore();
    };
    await cutOff(Deck as never, "create");
    await cutOff(Record as never, "updateOne");
    await cutOff(Deck as never, "updateOne");
    // The deck was made before the last two stopped, and it's used again.
    expect(await Deck.find().lean()).toMatchObject([{ cardCount: 0 }]);

    // Wrote the last card, then stopped before the topic was closed.
    await expire();
    const writer = await runs.startRun();
    const task = await write(writer);
    await send(writer, task.taskId, batch(task));
    expect(await Task.countDocuments({ state: "open" })).toBe(1);
    await expire();
    await passAll();
    expect(await reasons(await runs.startRun())).toMatch(/Every topic/);
    expect(await Task.find().lean()).toMatchObject([{ state: "done" }]);
    expect(await Deck.find().lean()).toMatchObject([{ cardCount: 4 }]);
  });

  it("starts again if staff delete a half-written deck", async () => {
    await ready([2]);
    const runId = await runs.startRun();
    const task = await write(runId);
    const { deckId } = await send(runId, task.taskId, [card("1.1")]);
    await service.deleteDeck(deckId, staff);
    const again = await write(runId);
    expect(again).toMatchObject({ deckId: null, cardsLeftOnTopic: 4 });
    expect((await send(runId, again.taskId, batch(again))).deckId).not.toBe(deckId);
  });

  it("keeps the plan link away from students", async () => {
    const planId = await ready([1], 1);
    const runId = await runs.startRun();
    const task = await write(runId);
    const { deckId } = await send(runId, task.taskId, [card("1.1")]);
    await service.runDeckAction(deckId, { action: "publish", revision: 1, note: "" }, head);
    const { findLiveDeck } = await import("../../public");
    const live = await findLiveDeck(SUBJECT, "topic-a");
    expect(live).toMatchObject({ title: "Topic A", cardCount: 1 });
    expect(JSON.stringify(live)).not.toMatch(/duet/);
    expect(JSON.stringify(live)).not.toContain(planId);
    const doc = await Deck.findById(deckId).lean<{ live: object }>();
    expect(doc!.live).not.toHaveProperty("duet");
  });
});
