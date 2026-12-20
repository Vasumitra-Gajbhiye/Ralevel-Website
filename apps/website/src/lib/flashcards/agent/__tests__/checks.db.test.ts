// Blind checks, fixing and submitting, against the local test Mongo (docker,
// port 27028). Opt-in, see ../../__tests__/decks.db.test.ts:
//   RUN_DB_TESTS=1 pnpm exec vitest run --no-file-parallelism src/lib/flashcards
import type { Role } from "@/lib/roles";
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
const OUTLINE = {
  ...SYLLABUS,
  years: "2025-2027",
  sourceUrl: "https://www.cambridgeinternational.org/Images/664565-syllabus.pdf",
  topics: [
    {
      id: "1",
      title: "Waves",
      points: [
        { id: "1.1", text: "POINT-TEXT one" },
        { id: "1.2", text: "POINT-TEXT two" },
      ],
    },
  ],
};
const DIAGRAM = "/flashcard_images/wave.png";
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><text x="20" y="50">λ</text></svg>';

describe.skipIf(!enabled)("Checking, fixing and submitting (test database)", () => {
  let tasks: typeof import("../tasks");
  let checks: typeof import("../checks");
  let revise: typeof import("../revise");
  let submit: typeof import("../submit");
  let review: typeof import("../review");
  let plans: typeof import("../plans");
  let runs: typeof import("../runs");
  let outlines: typeof import("../outlines");
  let cards: typeof import("../cards");
  let decks: typeof import("../decks");
  let service: typeof import("../../service");
  let pub: typeof import("../../public");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Task: typeof import("@/models/flashcardTask").default;
  let Run: typeof import("@/models/flashcardRun").default;
  let Record: typeof import("@/models/flashcardCardRecord").default;
  let Diagram: typeof import("@/models/flashcardDiagram").default;
  let Subject: typeof import("@/models/resources2Data").default;
  let models: { init(): Promise<unknown>; deleteMany(filter: object): PromiseLike<unknown> }[];

  const start = () => runs.startRun();
  const getDeck = (id: string) => service.getDeck(id);

  let serial = 0;
  const word = () =>
    [...`${1000 + serial++}`].map((digit) => "bcdfghjklm"[Number(digit)] + "a").join("") + "x";
  const card = (point = "1.1", extra: object = {}) => ({
    type: "basic",
    question: `Define ${word()} ${word()}`,
    answer: `SECRET-ANSWER ${word()}`,
    hint: "SECRET-HINT",
    explanation: "SECRET-WHY",
    tags: ["SECRET-TAG"],
    points: [point],
    ...extra,
  });

  const approve = async () => {
    const input = z.object(outlines.outlineInput).parse(OUTLINE);
    const { outlineId } = await outlines.submitOutline("run_x", input);
    await outlines.reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
    return outlineId;
  };
  /** A deck made in a chat, with no plan. */
  const chatDeck = async (list: object[]) => {
    const outlineId = await approve();
    const writer = await start();
    const { deckId } = await cards.createDeckForAgent({
      outlineId,
      topicId: "1",
      title: "Waves",
      description: "",
    });
    const { cards: saved } = await cards.addCardsForAgent({
      runId: writer,
      deckId,
      outlineId,
      cards: cards.newCardsInput.parse(list),
    });
    return { outlineId, writer, deckId, ids: saved.map(({ cardId }) => cardId) };
  };
  /** A plan's deck, written to the end by one run. */
  const planDeck = async (cardsPerPoint = 1) => {
    const outlineId = await approve();
    const planId = (
      await plans.createPlan(plans.planInputSchema.parse({ ...SYLLABUS, cardsPerPoint }), head)
    ).id;
    const writer = await start();
    const task = (await tasks.nextTask(writer)) as { task: string; taskId: string };
    expect(task.task).toBe("write");
    const { deckId } = await tasks.addCardsForTask({
      runId: writer,
      taskId: task.taskId,
      cards: cards.newCardsInput.parse(
        ["1.1", "1.2"].flatMap((p) => Array.from({ length: cardsPerPoint }, () => card(p))),
      ),
    });
    expect((await tasks.nextTask(writer)).task).toBe("done");
    return { outlineId, planId, writer, deckId, writeTaskId: task.taskId };
  };

  /** More cards from another run, so a deck has more than one batch. */
  const addMore = async (deckId: string, outlineId: string, count: number) => {
    const result = await cards.addCardsForAgent({
      runId: await start(),
      deckId,
      outlineId,
      cards: cards.newCardsInput.parse(Array.from({ length: count }, () => card())),
    });
    return result.cards.map(({ cardId }) => cardId);
  };

  type Blind = {
    task: "blind_check";
    deckId: string;
    cards: { cardId: string; question: string }[];
    pictures: { label: string; png: Buffer }[];
  };
  const blind = async (runId: string): Promise<Blind> => {
    const task = await tasks.nextTask(runId);
    expect(task.task, JSON.stringify(task)).toBe("blind_check");
    return task as unknown as Blind;
  };
  type Revise = {
    reason: string;
    taskId: string;
    deckId: string;
    outlineId: string;
    cards: { cardId: string; version: string; problem?: string; question?: string }[];
  };
  const revision = async (runId: string): Promise<Revise> => {
    const task = await tasks.nextTask(runId);
    expect(task.task, JSON.stringify(task)).toBe("revise");
    return task as unknown as Revise;
  };
  const answer = (runId: string, deckId: string, ids: string[]) =>
    checks.submitBlindAnswers({
      runId,
      deckId,
      answers: ids.map((cardId) => ({ cardId, answer: "Mine" })),
    });
  const verdicts = (cardId: string, problem?: string) => {
    const passed = { passed: true, note: "" };
    return {
      cardId,
      answer: passed,
      single_answer: passed,
      syllabus: passed,
      wording: problem ? { passed: false, note: problem } : passed,
    };
  };
  const record = (runId: string, deckId: string, list: ReturnType<typeof verdicts>[]) =>
    checks.recordBlindChecks({ runId, deckId, checks: checks.blindChecksInput.parse(list) });
  /** One run checks everything it's given, failing the cards in `failing`. */
  const checkAll = async (failing: string[] = [], runId?: string) => {
    const id = runId ?? (await start());
    const task = await blind(id);
    const ids = task.cards.map(({ cardId }) => cardId);
    await answer(id, task.deckId, ids);
    const result = await record(
      id,
      task.deckId,
      ids.map((cardId) => verdicts(cardId, failing.includes(cardId) ? "It asks two things" : undefined)),
    );
    return { runId: id, ...result };
  };
  /** One run rewrites the failed cards it's given. */
  const fixAll = async () => {
    const runId = await start();
    const task = await revision(runId);
    expect(task.reason).toBe("failed_check");
    await revise.updateCardsForTask({
      runId,
      taskId: task.taskId,
      deckId: task.deckId,
      outlineId: task.outlineId,
      cards: cards.cardEditsInput.parse(
        task.cards.map(({ cardId, version }) => ({ ...card(), cardId, version })),
      ),
    });
    await tasks.finishTask({ runId, taskId: task.taskId, covered: [], skipped: [], notes: "" });
    return { runId, task };
  };
  const act = async (deckId: string, action: "publish" | "request_changes" | "submit", who = head, note = "") =>
    service.runDeckAction(deckId, { action, revision: (await getDeck(deckId)).revision, note }, who);
  /** Saves the deck through the editor's API, as a signed-in member of staff. */
  const editOnSite = async (deckId: string, index: number, change: object) => {
    const { PATCH } = await import("@/app/api/admin/flashcards/decks/[id]/route");
    session.current = {
      userId: "clerk_x",
      user: { email: "x@test.dev", name: "Xan", image: null },
      userData: { id: "x", roles: ["resource_staff"] as Role[], isOwner: false },
    };
    const deck = await getDeck(deckId);
    const body = {
      ...deck,
      cards: deck.cards.map((c, i) => (i === index ? { ...c, ...change } : c)),
    };
    const res = await PATCH(
      new Request("http://localhost/api", { method: "PATCH", body: JSON.stringify(body) }),
      { params: Promise.resolve({ id: deckId }) },
    );
    expect(res.status, await res.clone().text()).toBe(200);
  };
  const states = async (deckId: string) =>
    (await submit.trackDeck(deckId))!.cards.map(({ state }) => state);

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_MONGODB_URI;
    tasks = await import("../tasks");
    checks = await import("../checks");
    revise = await import("../revise");
    submit = await import("../submit");
    review = await import("../review");
    plans = await import("../plans");
    runs = await import("../runs");
    outlines = await import("../outlines");
    cards = await import("../cards");
    decks = await import("../decks");
    service = await import("../../service");
    pub = await import("../../public");
    Deck = (await import("@/models/flashcardDeck")).default;
    Task = (await import("@/models/flashcardTask")).default;
    Run = (await import("@/models/flashcardRun")).default;
    Record = (await import("@/models/flashcardCardRecord")).default;
    Diagram = (await import("@/models/flashcardDiagram")).default;
    const Plan = (await import("@/models/flashcardPlan")).default;
    const Outline = (await import("@/models/flashcardOutline")).default;
    const Control = (await import("@/models/flashcardAgentControl")).default;
    Subject = (await import("@/models/resources2Data")).default;
    models = [Deck, Task, Run, Record, Diagram, Plan, Outline, Control];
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

  /* ---------------------------- Who checks what ---------------------------- */

  it("shows only the question, with blanks hidden and diagrams as pictures", async () => {
    await Diagram.create({ path: DIAGRAM, svg: SVG, runId: "run_x", createdAt: new Date() });
    const { ids } = await chatDeck([
      card("1.1", { question: `What is λ here? ![A wave](${DIAGRAM})` }),
      {
        type: "cloze",
        text: "Light is a {{c1::SECRET-BLANK::kind of wave}} and {{c1::SECRET-TWO}} too",
        explanation: "SECRET-WHY",
        tags: ["SECRET-TAG"],
        points: ["1.2"],
      },
    ]);
    const task = await blind(await start());
    expect(task.cards).toMatchObject([
      { cardId: ids[0], question: expect.stringContaining("What is λ here?") },
      { cardId: ids[1], question: "Light is a ____ (kind of wave) and ____ too" },
    ]);
    expect(task).toMatchObject({ subject: "Test physics", level: "AS", topic: "Waves" });
    expect(JSON.stringify(task)).not.toMatch(/SECRET|POINT-TEXT|1\.1|1\.2/);
    expect(task.pictures).toHaveLength(1);
    expect(task.pictures[0].label).toBe("Diagram for card 1:");
    expect(task.pictures[0].png.subarray(1, 4).toString()).toBe("PNG");
  });

  it("shows the stored answer only once the run's own is locked in", async () => {
    const { deckId, ids } = await chatDeck([card()]);
    const runId = await start();
    await blind(runId);
    await expect(record(runId, deckId, [verdicts(ids[0])])).resolves.toMatchObject({
      results: [{ result: "not_saved" }],
    });
    const shown = await answer(runId, deckId, ids);
    expect(shown.answered).toMatchObject([
      {
        yourAnswer: "Mine",
        stored: { answer: expect.stringContaining("SECRET-ANSWER"), hint: "SECRET-HINT" },
        syllabusPoints: [{ id: "1.1", text: "POINT-TEXT one" }],
      },
    ]);
    // A second answer doesn't replace the first, and isn't counted.
    const again = await checks.submitBlindAnswers({
      runId,
      deckId,
      answers: [{ cardId: ids[0], answer: "Changed my mind" }],
    });
    expect(again.answered[0].yourAnswer).toBe("Mine");
    expect(await Run.findById(runId).lean()).toMatchObject({ cardsChecked: 1 });
    // A run that stops to ask gets them back to judge.
    expect(await tasks.nextTask(runId)).toMatchObject({
      task: "blind_check",
      answered: [{ yourAnswer: "Mine" }],
    });
    expect((await record(runId, deckId, [verdicts(ids[0])])).results).toEqual([
      { cardId: ids[0], result: "passed" },
    ]);
    expect(await states(deckId)).toEqual(["passed"]);
  });

  it("won't let a run check cards it wrote, read or checked before", async () => {
    const { deckId, writer, outlineId, ids } = await chatDeck([card()]);
    expect((await tasks.nextTask(writer)).task).toBe("done");

    const reader = await start();
    await decks.getDeckForAgent(reader, deckId);
    expect((await tasks.nextTask(reader)).task).toBe("done");

    // Reading it after being given the card is caught too.
    const sly = await start();
    await blind(sly);
    await decks.getDeckForAgent(sly, deckId);
    await expect(answer(sly, deckId, ids)).rejects.toThrow(/has read the deck/);

    const { runId: checker } = await checkAll();
    const editor = await start();
    const { version } = (await decks.getDeckForAgent(editor, deckId)).cards[0];
    await cards.updateCardsForAgent({
      runId: editor,
      deckId,
      outlineId,
      cards: cards.cardEditsInput.parse([{ ...card(), cardId: ids[0], version }]),
    });
    expect(await states(deckId)).toEqual(["unchecked"]);
    for (const runId of [checker, editor, writer]) {
      expect((await tasks.nextTask(runId)).task).toBe("done");
    }
    expect((await blind(await start())).cards).toHaveLength(1);
  });

  it("never gives one card to two runs, and hands expired claims on", async () => {
    const { deckId, outlineId, ids } = await chatDeck(Array.from({ length: 10 }, () => card()));
    const all = [...ids, ...(await addMore(deckId, outlineId, 5))];
    const runIds = await Promise.all(Array.from({ length: 6 }, start));
    const given = await Promise.all(runIds.map((id) => tasks.nextTask(id)));
    const claimed = given.flatMap((task) =>
      task.task === "blind_check" ? (task as unknown as Blind).cards.map((c) => c.cardId) : [],
    );
    expect(claimed.length).toBe(new Set(claimed).size);
    expect(claimed.sort()).toEqual([...all].sort());

    await Record.updateMany({}, { $set: { "claim.until": new Date(Date.now() - 1) } });
    const next = await start();
    const taken = await blind(next);
    expect(taken.cards).toHaveLength(10);
    const lost = taken.cards[0].cardId;
    const old = given.findIndex(
      (task) =>
        task.task === "blind_check" &&
        (task as unknown as Blind).cards.some(({ cardId }) => cardId === lost),
    );
    await expect(answer(runIds[old], deckId, [lost])).rejects.toThrow(/taken it over/);
  });

  it("stops a run at 30 checks", async () => {
    await chatDeck([card()]);
    const runId = await start();
    await Run.updateOne({ _id: runId }, { $set: { cardsChecked: 30 } });
    const task = await tasks.nextTask(runId);
    expect((task as unknown as { reasons: string[] }).reasons.join()).toMatch(/checked its 30/);
  });

  it("frees claimed cards when paused or stopped, and refuses to save while paused", async () => {
    const { planId, deckId } = await planDeck();
    const a = await start();
    await blind(a);
    await runs.setPaused(true, "Xan");
    const held = () => Record.countDocuments({ "claim.until": { $gt: new Date() } });
    expect(await held()).toBe(0);
    await expect(runs.requireRun(a, { writes: true })).rejects.toThrow(/paused/);
    await runs.setPaused(false, "Xan");

    await blind(a);
    await runs.stopRun(a, "");
    expect(await held()).toBe(0);

    const b = await start();
    await blind(b);
    await plans.setPlanActive(planId, false);
    expect(await held()).toBe(0);
    expect((await tasks.nextTask(await start())).task).toBe("done");
    await plans.setPlanActive(planId, true);
    expect((await blind(await start())).deckId).toBe(deckId);
  });

  it("gives nothing away when paused while taking cards", async () => {
    await chatDeck([card()]);
    const real = Record.updateOne.bind(Record);
    vi.spyOn(Record, "updateOne").mockImplementationOnce(((...args: Parameters<typeof real>) =>
      runs.setPaused(true, "Xan").then(() => real(...args))) as never);
    expect((await tasks.nextTask(await start())).task).toBe("done");
    expect(await Record.countDocuments({ "claim.until": { $gt: new Date() } })).toBe(0);
  });

  /* ------------------------------- Versions -------------------------------- */

  it("clears a pass when anyone edits the card, through MCP or the site", async () => {
    const { deckId } = await chatDeck([card(), card()]);
    await checkAll();
    expect(await states(deckId)).toEqual(["passed", "passed"]);
    await editOnSite(deckId, 1, { explanation: "Because of energy" });
    expect(await states(deckId)).toEqual(["passed", "unchecked"]);
  });

  it("throws a check away when the card changed meanwhile", async () => {
    const { deckId, ids } = await chatDeck([card()]);
    const runId = await start();
    await blind(runId);
    await answer(runId, deckId, ids);
    await editOnSite(deckId, 0, { explanation: "New" });
    expect((await record(runId, deckId, [verdicts(ids[0])])).results).toMatchObject([
      { result: "not_saved", reason: expect.stringContaining("changed") },
    ]);
    expect(await states(deckId)).toEqual(["unchecked"]);

    // And before answering: the question on show may be out of date.
    const other = await start();
    await blind(other);
    await editOnSite(deckId, 0, { explanation: "Newer" });
    await expect(answer(other, deckId, ids)).rejects.toThrow(/changed since/);
  });

  it("needs a reason for a failure, and a verdict on every diagram", async () => {
    expect(() =>
      checks.blindChecksInput.parse([
        { ...verdicts("x"), wording: { passed: false, note: "" } },
      ]),
    ).toThrow(/Say what/);
    await Diagram.create({ path: DIAGRAM, svg: SVG, runId: "run_x", createdAt: new Date() });
    const { deckId, ids } = await chatDeck([
      card("1.1", { explanation: `Look: ![A wave](${DIAGRAM})` }),
    ]);
    const runId = await start();
    expect((await blind(runId)).pictures).toEqual([]);
    expect((await answer(runId, deckId, ids)).pictures).toHaveLength(1);
    await expect(record(runId, deckId, [verdicts(ids[0])])).rejects.toThrow(/have a diagram/);
    const passed = { passed: true, note: "" };
    const result = await record(runId, deckId, [{ ...verdicts(ids[0]), diagram: passed } as never]);
    expect(result.results[0].result).toBe("passed");
  });

  it("clears the check when only the syllabus point is corrected", async () => {
    const { deckId, ids } = await chatDeck([card("1.1")]);
    await checkAll(ids);
    const runId = await start();
    const task = await revision(runId);
    const { cardId, version, problem: _problem, ...same } = task.cards[0];
    expect(task.cards[0].problem).toMatch(/It asks two things/);
    const send = (points: string[]) =>
      revise.updateCardsForTask({
        runId,
        taskId: task.taskId,
        deckId,
        outlineId: task.outlineId,
        cards: cards.cardEditsInput.parse([{ ...same, cardId, version, points }]),
      });
    await expect(send(["1.1"])).rejects.toThrow(/same as it is now/);
    await send(["1.2"]);
    expect(await states(deckId)).toEqual(["unchecked"]);
    expect((await decks.getDeckForAgent(runId, deckId)).cards[0].points).toEqual(["1.2"]);
  });

  /* -------------------------------- Failures ------------------------------- */

  it("has another run fix a failed card, and drops it after the third failure", async () => {
    const { deckId } = await planDeck();
    const [bad, good] = (await getDeck(deckId)).cards.map(({ id }) => id);

    const { runId: checker } = await checkAll([bad]);
    expect(await states(deckId)).toEqual(["failed", "passed"]);
    expect((await tasks.nextTask(checker)).task).toBe("done");
    await fixAll();
    await checkAll([bad]);
    await fixAll();
    expect((await getDeck(deckId)).status).toBe("draft");
    const last = await checkAll([bad]);
    expect(last.results[0].reason).toMatch(/after two fixes/);

    // The rest of the deck is fine, so it goes to a person without the card.
    expect(last).toMatchObject({ deckSubmitted: true });
    const deck = await getDeck(deckId);
    expect(deck.cards.map(({ id }) => id)).toEqual([good]);
    expect(deck).toMatchObject({ status: "in_review", submittedBy: { userId: "agent:duet" } });
    expect(deck.history.at(-2)).toMatchObject({
      type: "cards_removed",
      note: expect.stringMatching(/Removed ".+" after 3 failed checks\. Wording: It asks two things/),
    });
    // Its point is shown to the reviewer, not written again.
    expect((await review.getDeckChecks(deckId))!.skipped).toMatchObject([
      { id: "1.1", text: "POINT-TEXT one", reason: expect.stringMatching(/Failed 3 checks/) },
    ]);
    const [plan] = await plans.activePlans();
    const { topics } = (await outlines.findOutlineFor(SYLLABUS))!;
    const { topicProgress } = await import("../topics");
    const progress = await topicProgress(plan, topics[0], { covered: [], skipped: [] });
    expect(progress).toMatchObject({ cardsLeft: 0, missing: [] });
    expect([...progress.dropped.keys()]).toEqual(["1.1"]);
  });

  it("finishes the third failure if the server stopped before dropping the card", async () => {
    const { deckId } = await planDeck();
    const [bad] = (await getDeck(deckId)).cards.map(({ id }) => id);
    const runId = await start();
    const task = await blind(runId);
    const ids = task.cards.map((c) => c.cardId);
    await answer(runId, deckId, ids);
    await Record.updateOne({ cardId: bad }, { $set: { failures: 2 } });
    const spy = vi.spyOn(Deck, "updateOne").mockRejectedValueOnce(new Error("cut off"));
    await expect(record(runId, deckId, ids.map((id) => verdicts(id, id === bad ? "Wrong" : undefined)))).rejects.toThrow("cut off");
    spy.mockRestore();
    expect((await getDeck(deckId)).cardCount).toBe(2);
    expect((await tasks.nextTask(await start())).task).toBe("done");
    expect(await getDeck(deckId)).toMatchObject({ cardCount: 1, status: "in_review" });
  });

  it("puts a live card back instead of removing it", async () => {
    const { deckId } = await planDeck();
    await checkAll();
    await act(deckId, "publish");
    const live = (await getDeck(deckId)).cards;
    const editor = await start();
    const { version } = (await decks.getDeckForAgent(editor, deckId)).cards[0];
    const outline = (await Record.findOne({ deckId }).lean<{ writes: { outlineId: string }[] }>())!;
    await cards.updateCardsForAgent({
      runId: editor,
      deckId,
      outlineId: outline.writes[0].outlineId,
      cards: cards.cardEditsInput.parse([{ ...card(), cardId: live[0].id, version }]),
    });
    expect(await states(deckId)).toEqual(["unchecked", "passed"]);
    await Record.updateOne({ cardId: live[0].id }, { $set: { failures: 2 } });
    await checkAll([live[0].id]);

    const deck = await getDeck(deckId);
    expect(deck.cards).toEqual(live);
    expect(deck.history.at(-1)!.note).toMatch(/Put back the live version/);
    // It matches what students see, so nothing more happens to it.
    expect(await states(deckId)).toEqual(["live", "passed"]);
    expect((await Record.findOne({ cardId: live[0].id }).lean<{ failures: number }>())!.failures).toBe(0);
    expect((await tasks.nextTask(await start())).task).toBe("done");
    expect((await getDeck(deckId)).status).toBe("draft");
  });

  it("holds a deck when a card a person edited fails, and never touches the card", async () => {
    const { deckId } = await planDeck();
    const [edited] = (await getDeck(deckId)).cards.map(({ id }) => id);
    await Record.updateOne({ cardId: edited }, { $set: { failures: 2 } });
    await editOnSite(deckId, 0, { question: "My own question?" });
    await checkAll([edited]);
    const before = await getDeck(deckId);
    expect(before.cards[0]).toMatchObject({ question: "My own question?" });
    expect((await tasks.nextTask(await start())).task).toBe("done");
    expect(await getDeck(deckId)).toEqual(before);
    expect(await submit.listHeldDecks()).toMatchObject([
      { id: deckId, reason: expect.stringMatching(/Card 1 failed.*It asks two things/) },
    ]);

    // The person fixes it, it passes, and the deck moves on.
    await editOnSite(deckId, 0, { question: "My better question?" });
    expect(await submit.listHeldDecks()).toEqual([]);
    await checkAll();
    expect((await getDeck(deckId)).status).toBe("in_review");
  });

  it("only lets a fix touch the failed cards, and won't finish without trying", async () => {
    const { deckId } = await planDeck();
    const [bad, good] = (await getDeck(deckId)).cards.map(({ id }) => id);
    await checkAll([bad]);
    const runId = await start();
    const task = await revision(runId);
    expect(task.cards.map((c) => c.cardId)).toEqual([bad]);
    const { version } = (await decks.getDeckForAgent(runId, deckId)).cards[1];
    const common = { runId, taskId: task.taskId, deckId, outlineId: task.outlineId };
    await expect(
      revise.updateCardsForTask({
        ...common,
        cards: cards.cardEditsInput.parse([{ ...card("1.2"), cardId: good, version }]),
      }),
    ).rejects.toThrow(/Only the failed cards/);
    await expect(
      revise.addCardsForRevision({ ...common, cards: cards.newCardsInput.parse([card()]) }),
    ).rejects.toThrow(/not adding/);
    const finish = (dropCards: { cardId: string; version: string }[]) =>
      tasks.finishTask({ runId, taskId: task.taskId, covered: [], skipped: [], notes: "", dropCards });
    await expect(finish([])).rejects.toThrow(/Not finished yet/);
    await expect(finish([{ cardId: good, version }])).rejects.toThrow(/isn't one of the failed/);
    expect(await Run.findById(runId).lean()).toMatchObject({ cardsWritten: 0 });
    await finish([{ cardId: bad, version: task.cards[0].version }]);
    expect(await getDeck(deckId)).toMatchObject({ cardCount: 1, status: "in_review" });
  });

  it("holds a deck with nothing left in it", async () => {
    const { deckId } = await planDeck();
    const ids = (await getDeck(deckId)).cards.map(({ id }) => id);
    await Record.updateMany({}, { $set: { failures: 2 } });
    await checkAll(ids);
    expect(await getDeck(deckId)).toMatchObject({ cardCount: 0, status: "draft" });
    expect(await submit.listHeldDecks()).toMatchObject([{ reason: expect.stringMatching(/Every card/) }]);
    expect((await tasks.nextTask(await start())).task).toBe("done");
  });

  /* ------------------------------- Submitting ------------------------------ */

  it("submits a plan's deck by itself, but not a half-written one", async () => {
    const { deckId, writeTaskId } = await planDeck();
    await Task.updateOne({ _id: writeTaskId }, { $set: { state: "open" } });
    expect(await checkAll()).not.toHaveProperty("deckSubmitted");
    expect((await getDeck(deckId)).status).toBe("draft");
    // The topic is finished, so closing it sends the deck off.
    expect((await tasks.nextTask(await start())).task).toBe("done");
    expect((await getDeck(deckId)).status).toBe("in_review");
  });

  it("sends off a finished deck that a cut-off run left behind", async () => {
    const { deckId } = await planDeck();
    vi.spyOn(Deck, "updateOne").mockRejectedValueOnce(new Error("cut off"));
    await expect(checkAll()).rejects.toThrow("cut off");
    expect((await getDeck(deckId)).status).toBe("draft");
    await tasks.nextTask(await start());
    expect((await getDeck(deckId)).status).toBe("in_review");
  });

  it("won't submit a deck that changed after its cards were compared", async () => {
    const { deckId } = await planDeck();
    const tracked = (await submit.trackDeck(deckId))!;
    for (const entry of tracked.cards) entry.state = "passed";
    await editOnSite(deckId, 0, { explanation: "Changed" });
    expect(await submit.settleDeck(tracked)).toMatchObject({ submitted: false });
    expect((await getDeck(deckId)).status).toBe("draft");
  });

  it("doesn't submit staff's later edits to a plan deck by itself", async () => {
    const { deckId } = await planDeck();
    await checkAll();
    await act(deckId, "publish");
    await editOnSite(deckId, 0, { explanation: "Half done" });
    await checkAll();
    expect(await states(deckId)).toEqual(["passed", "passed"]);
    expect((await getDeck(deckId)).status).toBe("draft");
  });

  it("submits a chat's deck when asked: now, or once its checks pass", async () => {
    const { deckId } = await chatDeck([card()]);
    await checkAll();
    expect((await getDeck(deckId)).status).toBe("draft");
    expect(await submit.submitForReview(deckId)).toMatchObject({ submitted: true });
    await expect(submit.submitForReview(deckId)).rejects.toThrow(/already in review/);

    // Queued: an edit clears the check, so it waits for a new one.
    await act(deckId, "request_changes", head, "Explain it");
    await editOnSite(deckId, 0, { explanation: "Longer" });
    expect(await submit.submitForReview(deckId)).toMatchObject({
      submitted: false,
      waitingFor: "1 card to pass a check",
    });
    const runId = await start();
    await revision(runId);
    await runs.stopRun(runId, "");
    await Task.updateMany({ kind: "revise" }, { $set: { state: "done" } });
    expect(await checkAll()).toMatchObject({ deckSubmitted: true });
    // Asking once sends it once.
    expect((await Deck.findById(deckId).lean<{ duet?: object }>())!.duet).not.toHaveProperty("submitWhenChecked");
  });

  it("lets untouched staff cards through, but not failed or unchecked ones", async () => {
    const outlineId = await approve();
    const { id: deckId } = await service.createDeck(
      {
        subject: SUBJECT,
        title: "Staff deck",
        description: "",
        board: "CAIE",
        level: "AS",
        topic: "",
        source: "manual",
        cards: [
          { type: "basic", question: "Staff question?", answer: "A", hint: "", explanation: "", tags: [] },
        ],
      },
      staff,
    );
    const { cards: added } = await cards.addCardsForAgent({
      runId: await start(),
      deckId,
      outlineId,
      cards: cards.newCardsInput.parse([card()]),
    });
    expect(await states(deckId)).toEqual(["staff", "unchecked"]);
    expect((await submit.submitForReview(deckId)).submitted).toBe(false);
    await checkAll([added[0].cardId]);
    expect(await getDeck(deckId)).toMatchObject({ status: "draft" });
    expect((await submit.submitForReview(deckId)).submitted).toBe(false);
    await fixAll();
    await checkAll();
    expect((await getDeck(deckId)).status).toBe("in_review");
    expect(await states(deckId)).toEqual(["staff", "passed"]);
  });

  /* -------------------------- Requests for changes ------------------------- */

  it("revises what a reviewer asked for, once, then checks and resubmits", async () => {
    const { deckId } = await planDeck(2);
    await checkAll();
    await act(deckId, "request_changes", head, "Card 1 is too vague. Remove card 4.");

    const reviser = await start();
    const task = await revision(reviser);
    expect(task).toMatchObject({
      reason: "changes_requested",
      reviewNote: "Card 1 is too vague. Remove card 4.",
      deckId,
    });
    expect(task.cards).toHaveLength(4);
    // Nobody else gets it meanwhile.
    expect((await tasks.nextTask(await start())).task).toBe("done");

    const common = { runId: reviser, taskId: task.taskId, deckId, outlineId: task.outlineId };
    await revise.updateCardsForTask({
      ...common,
      cards: cards.cardEditsInput.parse([
        { ...card(), cardId: task.cards[0].cardId, version: task.cards[0].version },
      ]),
    });
    await revise.addCardsForRevision({ ...common, cards: cards.newCardsInput.parse([card("1.2")]) });
    expect(await Run.findById(reviser).lean()).toMatchObject({ cardsWritten: 2 });
    // Cut off here, the next run can see what's been done.
    expect((await revision(reviser)).cards[0]).toMatchObject({ changedSinceRequest: true });

    const finish = (notes: string) =>
      tasks.finishTask({
        runId: reviser,
        taskId: task.taskId,
        covered: [],
        skipped: [],
        notes,
        dropCards: [{ cardId: task.cards[3].cardId, version: task.cards[3].version }],
      });
    await expect(finish("")).rejects.toThrow(/Add notes/);
    expect(await finish("Reworded card 1 and removed card 4.")).toMatchObject({ finished: true });
    expect(await finish("Again")).toMatchObject({ finished: true });

    // Not handed out again while the changes are being checked.
    const checker = await start();
    expect((await blind(checker)).cards).toHaveLength(2);
    expect((await tasks.nextTask(await start())).task).toBe("done");
    expect(await checkAll([], checker)).toMatchObject({ deckSubmitted: true });
    const deck = await getDeck(deckId);
    expect(deck).toMatchObject({ status: "in_review", cardCount: 4 });
    expect(deck.history.at(-1)).toMatchObject({
      type: "submitted",
      note: "Reworded card 1 and removed card 4.",
    });

    // A second request is a new task.
    await act(deckId, "request_changes", head, "One more thing");
    expect((await revision(await start())).taskId).not.toBe(task.taskId);
  });

  it("drops only cards the agent made that students have never seen", async () => {
    const { deckId } = await planDeck();
    await checkAll();
    await act(deckId, "publish");
    const runId = await start();
    const outlineId = (await outlines.findOutlineFor(SYLLABUS))!._id.toString();
    await cards.addCardsForAgent({ runId, deckId, outlineId, cards: cards.newCardsInput.parse([card()]) });
    await checkAll();
    await submit.submitForReview(deckId);
    await act(deckId, "request_changes", head, "Remove cards 1 and 3");

    const reviser = await start();
    const task = await revision(reviser);
    const drop = (index: number) =>
      tasks.finishTask({
        runId: reviser,
        taskId: task.taskId,
        covered: [],
        skipped: [],
        notes: "Done",
        dropCards: [{ cardId: task.cards[index].cardId, version: task.cards[index].version }],
      });
    const live = (await getDeck(deckId)).live;
    await expect(drop(0)).rejects.toThrow(/students have seen it/);
    await drop(2);
    expect((await getDeck(deckId)).live).toEqual(live);
    expect((await getDeck(deckId)).cardCount).toBe(2);
    // The drop left nothing to review, so a person is told.
    expect(await submit.listHeldDecks()).toMatchObject([{ reason: expect.stringMatching(/Nothing differs/) }]);
  });

  it("leaves requests on decks that staff submitted to staff", async () => {
    const { deckId } = await chatDeck([card()]);
    await act(deckId, "submit", staff);
    await act(deckId, "request_changes", head, "Fix it");
    expect((await tasks.nextTask(await start())).task).toBe("blind_check");
  });

  /* ------------------------------ What people see -------------------------- */

  it("shows reviewers the checks, and students none of it", async () => {
    const { deckId } = await planDeck();
    const [bad] = (await getDeck(deckId)).cards.map(({ id }) => id);
    await checkAll([bad]);
    const shown = (await review.getDeckChecks(deckId))!;
    expect(shown.cards[bad]).toEqual({
      state: "failed",
      note: "Wording: It asks two things",
      points: [{ id: "1.1", text: "POINT-TEXT one" }],
    });
    expect(await review.decksWithAgentCards([deckId, "x"])).toEqual([deckId]);

    await fixAll();
    await checkAll();
    await act(deckId, "publish");
    const doc = await Deck.findById(deckId).lean<{ slug: string; live: object }>();
    expect(JSON.stringify(doc!.live)).not.toMatch(/duet|run_|check|1\.1|POINT-TEXT/i);
    for (const c of (await pub.findLiveDeck(SUBJECT, doc!.slug))!.cards) {
      expect(Object.keys(c).sort()).toEqual(
        ["answer", "explanation", "hint", "id", "question", "tags", "type"],
      );
    }

    const { id } = await service.createDeck(
      { subject: SUBJECT, title: "By staff", description: "", board: "", level: "", topic: "", source: "manual", cards: [] },
      staff,
    );
    expect(await review.getDeckChecks(id)).toBeNull();
  });
});
