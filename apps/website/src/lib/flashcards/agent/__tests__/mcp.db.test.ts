// Drives the route with the real MCP client against the local test Mongo
// (docker, port 27028). Opt-in, see ../../__tests__/decks.db.test.ts:
//   RUN_DB_TESTS=1 pnpm exec vitest run --no-file-parallelism src/lib/flashcards
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
const enabled = process.env.RUN_DB_TESTS === "1";
const SUBJECT = "fc-test-physics";
const KEY = "test-key-".repeat(5);
const PNG_PATH = "/flashcard_images/test.png";
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><text x="20" y="50">λ</text></svg>';

const PASS = (cardId: string) => {
  const passed = { passed: true, note: "" };
  return { cardId, answer: passed, single_answer: passed, syllabus: passed, wording: passed };
};

const OUTLINE = {
  subject: SUBJECT,
  board: "CAIE",
  level: "AS",
  code: "9702",
  years: "2025-2027",
  sourceUrl: "https://www.cambridgeinternational.org/Images/664565-syllabus.pdf",
  topics: [{ id: "7", title: "Waves", points: [{ id: "7.1.1", text: "describe waves" }] }],
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));

describe.skipIf(!enabled)("Flashcards MCP server (test database)", () => {
  let route: typeof import("@/app/api/agent/v1/flashcards/mcp/route");
  let service: typeof import("../../service");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Run: typeof import("@/models/flashcardRun").default;
  let Diagram: typeof import("@/models/flashcardDiagram").default;
  let Outline: typeof import("@/models/flashcardOutline").default;
  let CardRecord: typeof import("@/models/flashcardCardRecord").default;
  let Task: typeof import("@/models/flashcardTask").default;
  let Plan: typeof import("@/models/flashcardPlan").default;
  let Control: typeof import("@/models/flashcardAgentControl").default;
  let Subject: typeof import("@/models/resources2Data").default;
  let setUploader: typeof import("../diagrams").setDiagramUploaderForTests;
  let client: Client;

  const staff = { userId: "aisha", name: "Aisha", canPublish: false, via: "web" as const };
  const head = { userId: "maeve", name: "Maeve", canPublish: true, via: "web" as const };

  async function connect(key = KEY): Promise<Client> {
    const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
    const { StreamableHTTPClientTransport } = await import(
      "@modelcontextprotocol/sdk/client/streamableHttp.js"
    );
    const next = new Client({ name: "test", version: "1.0.0" });
    await next.connect(
      new StreamableHTTPClientTransport(new URL("http://localhost/api/agent/v1/flashcards/mcp"), {
        requestInit: { headers: { Authorization: `Bearer ${key}` } },
        fetch: async (url, init) => {
          const req = new Request(url, init);
          return route[req.method as "GET" | "POST" | "DELETE"](req);
        },
      }),
    );
    return next;
  }

  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = (await client.callTool({ name, arguments: args })) as CallToolResult;
    const first = result.content[0];
    const text = first.type === "text" ? first.text : "";
    return { text, isError: result.isError ?? false, content: result.content };
  };
  const read = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await call(name, args);
    expect(result.isError, result.text).toBe(false);
    return JSON.parse(result.text);
  };
  const start = async (): Promise<string> => (await read("start_run")).runId;

  const makeDeck = (title: string, extra: object = {}) =>
    service.createDeck(
      {
        subject: SUBJECT,
        title,
        description: "",
        board: "",
        level: "",
        topic: "",
        source: "manual",
        cards: [
          { type: "basic", question: "What is v?", answer: "SECRET", hint: "", explanation: "", tags: [] },
        ],
        ...extra,
      },
      staff,
    );

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_MONGODB_URI;
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "test");
    route = await import("@/app/api/agent/v1/flashcards/mcp/route");
    service = await import("../../service");
    Deck = (await import("@/models/flashcardDeck")).default;
    Run = (await import("@/models/flashcardRun")).default;
    Diagram = (await import("@/models/flashcardDiagram")).default;
    Outline = (await import("@/models/flashcardOutline")).default;
    CardRecord = (await import("@/models/flashcardCardRecord")).default;
    Task = (await import("@/models/flashcardTask")).default;
    Plan = (await import("@/models/flashcardPlan")).default;
    Control = (await import("@/models/flashcardAgentControl")).default;
    Subject = (await import("@/models/resources2Data")).default;
    setUploader = (await import("../diagrams")).setDiagramUploaderForTests;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck, Run, Diagram, Outline, CardRecord, Task, Plan, Control].map((model) => model.init()));
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({ slug: SUBJECT, subject: "Test physics" });
  });

  const clear = () =>
    Promise.all([Deck, Run, Diagram, Outline, CardRecord, Task, Plan, Control].map((model) => model.deleteMany({})));

  beforeEach(async () => {
    vi.stubEnv("FLASHCARDS_AGENT_KEY", KEY);
    setUploader(async () => ({ path: PNG_PATH }));
    await clear();
    client = await connect();
  });

  afterEach(async () => {
    await client.close();
  });

  afterAll(async () => {
    setUploader(null);
    vi.unstubAllEnvs();
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await clear();
    await (await import("mongoose")).default.disconnect();
  });

  it("refuses to connect without the right key", async () => {
    await expect(connect("wrong")).rejects.toThrow();
    for (const method of ["GET", "POST", "DELETE"] as const) {
      const res = await route[method](new Request("http://localhost/mcp", { method }));
      expect(res.status).toBe(401);
    }
  });

  it("answers 405 to GET and DELETE with the key", async () => {
    for (const method of ["GET", "DELETE"] as const) {
      const res = await route[method](
        new Request("http://localhost/mcp", { method, headers: { Authorization: `Bearer ${KEY}` } }),
      );
      expect(res.status).toBe(405);
    }
  });

  // Extend the list when adding tools. Nothing here may publish, unpublish,
  // approve or delete: that's for people, on the site.
  it("offers exactly these tools, and none that could publish", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "add_cards",
      "create_deck",
      "finish_task",
      "get_deck",
      "get_instructions",
      "get_outline",
      "list_decks",
      "list_subjects",
      "next_task",
      "pause_runs",
      "preview_diagram",
      "record_blind_checks",
      "resume_runs",
      "run_status",
      "start_run",
      "stop_run",
      "submit_blind_answers",
      "submit_for_review",
      "submit_outline",
      "update_cards",
    ]);
    for (const tool of tools) {
      expect(tool.name).not.toMatch(/publish|approve|delete|discard/);
      expect(tool.annotations).toMatchObject({ destructiveHint: false, openWorldHint: false });
    }
  });

  it("starts a run with the instructions", async () => {
    const result = await call("start_run");
    const { runId, status } = JSON.parse(result.text);
    expect(runId).toMatch(/^run_[a-z0-9]{12}$/);
    expect(status).toEqual({ paused: false, decksInReview: 0, outlinesWaitingForApproval: 0 });
    expect(result.content[1]).toMatchObject({ text: expect.stringContaining("how to work") });
    expect((await call("get_instructions")).text).toContain("## Syllabus outlines");
    expect(await Run.countDocuments()).toBe(1);
  });

  it("refuses an unknown, malformed or stopped run on every tool that takes one", async () => {
    const stopped = await start();
    await Run.updateOne({ _id: stopped }, { $set: { stoppedAt: new Date() } });
    const { tools } = await client.listTools();
    const withRun = tools.filter((tool) => "runId" in (tool.inputSchema.properties ?? {}));
    expect(withRun).toHaveLength(16);
    for (const { name } of withRun) {
      const card = { type: "basic", question: "Q", answer: "A", points: ["1"] };
      const args = {
        deckId: "0".repeat(24),
        taskId: "0".repeat(24),
        svg: SVG,
        outlineId: "0".repeat(24),
        topicId: "1",
        title: "T",
        cards: [{ ...card, cardId: "x", version: "y" }],
        answers: [{ cardId: "x", answer: "A" }],
        checks: [PASS("x")],
        ...OUTLINE,
      };
      for (const runId of ["run_aaaaaaaaaaaa", "nope"]) {
        expect((await call(name, { ...args, runId })).text).toMatch(/runId doesn't exist/);
      }
      // Stopping twice is fine.
      if (name === "stop_run") continue;
      expect((await call(name, { ...args, runId: stopped })).text).toMatch(/was stopped/);
    }
  });

  it("updates lastSeenAt at most every 30 seconds", async () => {
    const runId = await start();
    const seen = async () => (await Run.findById(runId).lean<{ lastSeenAt: Date }>())!.lastSeenAt;
    const first = await seen();
    await call("list_subjects", { runId });
    expect(await seen()).toEqual(first);
    const old = new Date(Date.now() - 31_000);
    await Run.updateOne({ _id: runId }, { $set: { lastSeenAt: old } });
    await call("list_subjects", { runId });
    expect((await seen()).getTime()).toBeGreaterThan(old.getTime());
  });

  it("lists subjects and filters decks, without answers or staff names", async () => {
    const runId = await start();
    expect((await read("list_subjects", { runId })).subjects).toContainEqual({
      slug: SUBJECT,
      name: "Test physics",
    });
    await makeDeck("Waves", { board: "CAIE", level: "AS", topic: "Waves" });
    const forces = await makeDeck("Forces", { board: "AQA" });
    await service.runDeckAction(forces.id, { action: "submit", revision: 0, note: "" }, staff);

    const titles = async (filters: object) =>
      (await read("list_decks", { runId, ...filters })).decks.map((d: { title: string }) => d.title);
    expect(await titles({})).toEqual(["Forces", "Waves"]);
    expect(await titles({ subject: SUBJECT, board: "CAIE" })).toEqual(["Waves"]);
    expect(await titles({ level: "AS" })).toEqual(["Waves"]);
    expect(await titles({ status: "in_review" })).toEqual(["Forces"]);
    expect(await titles({ search: "wav", status: "in_review" })).toEqual([]);
    expect(await titles({ page: 2 })).toEqual([]);

    const { text } = await call("list_decks", { runId });
    expect(text).not.toMatch(/SECRET|What is v|Aisha/);
    expect((await call("list_decks", { runId, subject: "Physics" })).text).toMatch(/no subject/);
    expect(await Run.countDocuments({ seenDecks: { $ne: [] } })).toBe(0);
  });

  it("reads a deck, with versions that follow the content, and remembers it was seen", async () => {
    const runId = await start();
    const { id } = await makeDeck("Waves");
    const deck = await read("get_deck", { runId, deckId: id });
    expect(deck).toMatchObject({ deckId: id, status: "draft", canEdit: true, totalPages: 1 });
    expect(deck.cards[0]).toMatchObject({ number: 1, question: "What is v?", answer: "SECRET" });
    const run = await Run.findById(runId).lean<{ seenDecks: string[] }>();
    expect(run!.seenDecks).toEqual([id]);

    const saved = await service.getDeck(id);
    await service.updateDeck(
      id,
      {
        ...saved,
        board: "",
        level: "",
        cards: [...saved.cards.map((card) => ({ ...card, explanation: "Because" })), ...saved.cards],
      },
      staff,
    );
    const after = await read("get_deck", { runId, deckId: id });
    expect(after.cards[0].cardId).toBe(deck.cards[0].cardId);
    expect(after.cards[0].version).not.toBe(deck.cards[0].version);
    // The same content under another id is the same version.
    expect(after.cards[1].version).toBe(deck.cards[0].version);
  });

  it("shows the review note, and that a deck in review can't be edited", async () => {
    const runId = await start();
    const { id } = await makeDeck("Waves");
    await service.runDeckAction(id, { action: "submit", revision: 0, note: "" }, staff);
    expect((await read("get_deck", { runId, deckId: id })).canEdit).toBe(false);
    await service.runDeckAction(id, { action: "request_changes", revision: 1, note: "Fix 1" }, head);
    expect(await read("get_deck", { runId, deckId: id })).toMatchObject({
      canEdit: true,
      status: "changes_requested",
      reviewNote: "Fix 1",
    });
  });

  it("splits a big deck into pages", async () => {
    const runId = await start();
    const { id } = await makeDeck("Big", {
      cards: Array.from({ length: 101 }, (_, i) => ({
        type: "basic",
        question: `Q${i + 1}`,
        answer: "A",
        hint: "",
        explanation: "",
        tags: [],
      })),
    });
    expect((await read("get_deck", { runId, deckId: id })).cards).toHaveLength(100);
    const second = await read("get_deck", { runId, deckId: id, page: 2 });
    expect(second.cards).toMatchObject([{ number: 101, question: "Q101" }]);
    expect((await call("get_deck", { runId, deckId: id, page: 3 })).isError).toBe(true);
  });

  it("reports a missing deck and bad input plainly", async () => {
    const runId = await start();
    expect((await call("get_deck", { runId, deckId: "nope" })).text).toBe("Deck not found");
    expect((await call("list_decks", { runId, board: "IB" })).isError).toBe(true);
  });

  it("previews a diagram, and stores it only when asked", async () => {
    const runId = await start();
    const preview = await call("preview_diagram", { runId, svg: SVG });
    expect(preview.content[1]).toMatchObject({ type: "image", mimeType: "image/png" });
    expect(await Diagram.countDocuments()).toBe(0);

    for (let i = 0; i < 2; i++) {
      const saved = await call("preview_diagram", { runId, svg: SVG, alt: "The symbol", save: true });
      expect(saved.text).toContain(`![The symbol](${PNG_PATH})`);
    }
    expect(await Diagram.find().lean()).toMatchObject([{ path: PNG_PATH, runId }]);
    expect((await call("preview_diagram", { runId, svg: "<svg/>" })).text).toMatch(/viewBox/);
  });

  it("hides unexpected errors, and never logs the key", async () => {
    const runId = await start();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const find = vi.spyOn(Deck, "find").mockImplementation(() => {
      throw new Error("internal detail");
    });
    const result = await call("list_decks", { runId });
    find.mockRestore();
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/unexpected error/);
    expect(result.text).not.toContain("internal detail");
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
    log.mockRestore();
  });

  it("writes cards once a person has approved the outline", async () => {
    const runId = await start();
    const { outlineId } = await read("submit_outline", { runId, ...OUTLINE });
    expect((await read("start_run")).status.outlinesWaitingForApproval).toBe(1);
    const deckArgs = { runId, outlineId, topicId: "7", title: "Waves" };
    expect((await call("create_deck", deckArgs)).text).toMatch(/waiting for a person/);

    const { reviewOutline } = await import("../outlines");
    await reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
    expect(await read("get_outline", { runId, subject: SUBJECT })).toMatchObject({
      outlineId,
      status: "approved",
    });

    const { deckId } = await read("create_deck", deckArgs);
    const card = { type: "basic", question: "Define a wave", answer: "SECRET", points: ["7.1.1"] };
    const write = { runId, deckId, outlineId };
    const added = await read("add_cards", { ...write, cards: [card] });
    const edited = await read("update_cards", {
      ...write,
      cards: [{ ...card, ...added.cards[0], question: "Define a progressive wave" }],
    });
    expect(edited.cards[0].cardId).toBe(added.cards[0].cardId);
    expect((await read("get_deck", { runId, deckId })).cards).toMatchObject([
      { question: "Define a progressive wave", points: ["7.1.1"] },
    ]);

    // Problems with the input name the card and field.
    const bad = await call("add_cards", { ...write, cards: [card, { ...card, points: [] }] });
    expect(bad.isError).toBe(true);
    expect(bad.text).toMatch(/syllabus point/);
    const eleven = Array.from({ length: 11 }, () => card);
    expect((await call("add_cards", { ...write, cards: eleven })).isError).toBe(true);
    // An id in the input is ignored: only the server gives them out.
    const other = { ...card, question: "Define amplitude", id: "mine", cardId: "mine" };
    const { cards } = await read("add_cards", { ...write, cards: [other] });
    expect(cards[0].cardId).not.toBe("mine");
  });

  it("works through a plan, and stops when paused", async () => {
    const { createPlan } = await import("../plans");
    const { reviewOutline } = await import("../outlines");
    const { subject, level, code } = OUTLINE;
    await createPlan({ subject, board: "CAIE", level: level as "AS", code, cardsPerPoint: 1 }, head);
    const runId = await start();

    expect(await read("next_task", { runId })).toMatchObject({ task: "outline", code: "9702" });
    const { outlineId } = await read("submit_outline", { runId, ...OUTLINE });
    expect((await read("next_task", { runId })).task).toBe("done");
    await reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);

    const { taskId, writeNow } = await read("next_task", { runId });
    expect(writeNow).toBe(1);
    const card = { type: "basic", question: "Define a wave", answer: "SECRET", points: ["7.1.1"] };
    const both = { runId, taskId, outlineId, cards: [card] };
    expect((await call("add_cards", both)).text).toMatch(/either a taskId/);
    expect((await call("add_cards", { runId, cards: [card] })).text).toMatch(/either a taskId/);

    await read("pause_runs", { reason: "Holiday" });
    const write = { runId, taskId, cards: [card] };
    expect((await call("add_cards", write)).text).toMatch(/Nothing was saved\. All runs are paused/);
    expect((await read("next_task", { runId })).reasons[0]).toMatch(/Holiday/);
    expect((await read("start_run")).status).toMatchObject({ paused: true });
    expect((await call("preview_diagram", { runId, svg: SVG, alt: "x", save: true })).isError).toBe(true);
    expect((await call("list_decks", { runId })).isError).toBe(false);
    await read("resume_runs");

    await read("add_cards", write);
    expect(await read("finish_task", { runId, taskId })).toMatchObject({ finished: true });
    expect((await read("next_task", { runId })).task).toBe("done");
    expect(await read("run_status", { runId })).toMatchObject({
      paused: false,
      duetDecksWaiting: 1,
      thisRun: { cardsWrittenForPlans: 1, cardsLeft: 19, outlinesSubmitted: 1 },
      plans: [{ topicsDone: 1, topicCount: 1, cardsWritten: 1 }],
    });
    await read("stop_run", { runId });
    expect((await call("next_task", { runId })).text).toMatch(/was stopped/);
  });

  it("can't change what students see, whatever is called", async () => {
    const { id, cardIds } = await makeDeck("Waves");
    await service.runDeckAction(id, { action: "publish", revision: 0, note: "" }, head);
    const runId = await start();
    const { outlineId } = await read("submit_outline", { runId, ...OUTLINE });
    const { reviewOutline } = await import("../outlines");
    await reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
    const version = (await read("get_deck", { runId, deckId: id })).cards[0].version;
    const live = async () => {
      const doc = await Deck.findById(id).lean<{ live: unknown; status: string }>();
      return doc!.live;
    };
    const before = await live();

    const card = { type: "basic", question: "New one?", answer: "A", points: ["7.1.1"] };
    const common = { runId, deckId: id, outlineId, topicId: "7", title: "T", svg: SVG };
    const cards: Record<string, object[]> = {
      add_cards: [card],
      update_cards: [{ ...card, question: "Edited?", cardId: cardIds[0], version }],
    };
    const { tools } = await client.listTools();
    // These two end what the others need, so they go last.
    const ending = ["pause_runs", "stop_run"];
    const names = tools.map((tool) => tool.name).filter((name) => !ending.includes(name));
    for (const name of ["update_cards", ...names, ...ending]) {
      const result = await call(name, { ...common, cards: cards[name] });
      if (name === "add_cards") expect(result.isError, result.text).toBe(false);
      expect(await live(), name).toEqual(before);
    }
    expect(await service.getDeck(id)).toMatchObject({ status: "draft", cardCount: 2 });
  });

  // The promise the whole design rests on: whatever Duet calls, and whatever
  // state the deck is in, only a person changes what students see.
  it.each(["draft", "in_review", "changes_requested", "published"] as const)(
    "never changes the live copy of a deck that is %s",
    async (status) => {
      const { id } = await makeDeck("Waves", { board: "CAIE", level: "AS" });
      const act = async (action: "publish" | "submit" | "request_changes", who = head) =>
        service.runDeckAction(
          id,
          { action, revision: (await service.getDeck(id)).revision, note: "Fix it" },
          who,
        );
      await act("publish");
      const writer = await start();
      const { outlineId } = await read("submit_outline", { runId: writer, ...OUTLINE });
      const { reviewOutline } = await import("../outlines");
      await reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
      const card = { type: "basic", question: "Define a wave", answer: "SECRET", points: ["7.1.1"] };
      const added = await read("add_cards", { runId: writer, deckId: id, outlineId, cards: [card] });
      const { cardId, version } = added.cards[0];
      if (status === "in_review" || status === "changes_requested") await act("submit", staff);
      if (status === "changes_requested") await act("request_changes");
      if (status === "published") await act("publish");
      const before = (await service.getDeck(id)).live;

      const runId = await start();
      const args = (name: string): Record<string, unknown> => ({
        ...OUTLINE,
        runId,
        deckId: id,
        outlineId,
        topicId: "7",
        title: "T",
        svg: SVG,
        cards: [
          name === "update_cards"
            ? { ...card, question: "Define a transverse wave", cardId, version }
            : { ...card, question: "Define frequency" },
        ],
        answers: [{ cardId, answer: "Mine" }],
        checks: [PASS(cardId)],
      });
      const { tools } = await client.listTools();
      const ending = ["pause_runs", "resume_runs", "stop_run"];
      const names = tools.map(({ name }) => name).filter((name) => !ending.includes(name));
      // First in the order a run would use them, then everything.
      const order = ["next_task", "submit_blind_answers", "record_blind_checks", "submit_for_review"];
      for (const name of [...order, ...names, ...ending]) {
        await call(name, args(name));
        expect((await service.getDeck(id)).live, name).toEqual(before);
      }
    },
  );

  it("checks cards blind through the tools, with diagrams as images", async () => {
    const writer = await start();
    const { outlineId } = await read("submit_outline", { runId: writer, ...OUTLINE });
    const { reviewOutline } = await import("../outlines");
    await reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
    const { deckId } = await read("create_deck", {
      runId: writer,
      outlineId,
      topicId: "7",
      title: "Waves",
    });
    await call("preview_diagram", { runId: writer, svg: SVG, alt: "A symbol", save: true });
    const { cards } = await read("add_cards", {
      runId: writer,
      deckId,
      outlineId,
      cards: [
        {
          type: "basic",
          question: `Name this symbol ![A symbol](${PNG_PATH})`,
          answer: "SECRET",
          points: ["7.1.1"],
        },
      ],
    });
    const { cardId } = cards[0];
    expect((await read("submit_for_review", { runId: writer, deckId })).submitted).toBe(false);

    const runId = await start();
    const task = await call("next_task", { runId });
    expect(task.content.map(({ type }) => type)).toEqual(["text", "text", "image"]);
    expect(JSON.stringify(task.content)).not.toMatch(/SECRET|7\.1\.1|describe waves/);
    const shown = await read("submit_blind_answers", {
      runId,
      deckId,
      answers: [{ cardId, answer: "Lambda" }],
    });
    expect(shown.answered[0]).toMatchObject({ yourAnswer: "Lambda", stored: { answer: "SECRET" } });
    const verdict = { passed: true };
    const check = { ...PASS(cardId), diagram: verdict };
    const failed = { ...check, wording: { passed: false } };
    expect((await call("record_blind_checks", { runId, deckId, checks: [failed] })).text).toMatch(/Say what/);
    expect(await read("record_blind_checks", { runId, deckId, checks: [check] })).toMatchObject({
      results: [{ result: "passed" }],
      deckSubmitted: true,
    });
    expect((await service.getDeck(deckId)).status).toBe("in_review");
  });

  it("changes nothing on a deck in review", async () => {
    const { id } = await makeDeck("Waves");
    await service.runDeckAction(id, { action: "submit", revision: 0, note: "" }, staff);
    const before = await Deck.findById(id).lean();
    const runId = await start();
    const { tools } = await client.listTools();
    for (const { name } of tools) {
      await call(name, { runId, deckId: id, svg: SVG, alt: "A symbol", save: true, ...OUTLINE });
    }
    expect(await Deck.findById(id).lean()).toEqual(before);
  });
});
