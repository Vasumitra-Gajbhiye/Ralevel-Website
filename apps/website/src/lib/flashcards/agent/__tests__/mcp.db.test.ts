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

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));

describe.skipIf(!enabled)("Flashcards MCP server (test database)", () => {
  let route: typeof import("@/app/api/agent/v1/flashcards/mcp/route");
  let service: typeof import("../../service");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Run: typeof import("@/models/flashcardRun").default;
  let Diagram: typeof import("@/models/flashcardDiagram").default;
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
    Subject = (await import("@/models/resources2Data")).default;
    setUploader = (await import("../diagrams")).setDiagramUploaderForTests;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck.init(), Run.init(), Diagram.init()]);
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({ slug: SUBJECT, subject: "Test physics" });
  });

  beforeEach(async () => {
    vi.stubEnv("FLASHCARDS_AGENT_KEY", KEY);
    setUploader(async () => ({ path: PNG_PATH }));
    await Promise.all([Deck.deleteMany({}), Run.deleteMany({}), Diagram.deleteMany({})]);
    client = await connect();
  });

  afterEach(async () => {
    await client.close();
  });

  afterAll(async () => {
    setUploader(null);
    vi.unstubAllEnvs();
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Promise.all([Deck.deleteMany({}), Run.deleteMany({}), Diagram.deleteMany({})]);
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
      "get_deck",
      "get_instructions",
      "list_decks",
      "list_subjects",
      "preview_diagram",
      "start_run",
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
    expect(status).toEqual({ writingAvailable: false, decksInReview: 0 });
    expect(result.content[1]).toMatchObject({ text: expect.stringContaining("how to work") });
    expect((await call("get_instructions")).text).toContain("Writing isn't available yet");
    expect(await Run.countDocuments()).toBe(1);
  });

  it("refuses an unknown, malformed or stopped run on every tool that takes one", async () => {
    const stopped = await start();
    await Run.updateOne({ _id: stopped }, { $set: { stoppedAt: new Date() } });
    const { tools } = await client.listTools();
    const withRun = tools.filter((tool) => "runId" in (tool.inputSchema.properties ?? {}));
    expect(withRun).toHaveLength(4);
    for (const { name } of withRun) {
      const args = { deckId: "0".repeat(24), svg: SVG };
      for (const runId of ["run_aaaaaaaaaaaa", "nope"]) {
        expect((await call(name, { ...args, runId })).text).toMatch(/runId doesn't exist/);
      }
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

  it("changes nothing on any deck, whatever is called", async () => {
    const { id } = await makeDeck("Waves");
    await service.runDeckAction(id, { action: "publish", revision: 0, note: "" }, head);
    const before = await Deck.findById(id).lean();
    const runId = await start();
    const { tools } = await client.listTools();
    for (const { name } of tools) {
      await call(name, { runId, deckId: id, svg: SVG, alt: "A symbol", save: true });
    }
    expect(await Deck.findById(id).lean()).toEqual(before);
  });
});
