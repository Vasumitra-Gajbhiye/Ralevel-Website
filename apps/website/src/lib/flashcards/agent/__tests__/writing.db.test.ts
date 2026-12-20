// Outlines and writing cards, against the local test Mongo (docker, port
// 27028). Opt-in, see ../../__tests__/decks.db.test.ts:
//   RUN_DB_TESTS=1 pnpm exec vitest run --no-file-parallelism src/lib/flashcards
import type { Role } from "@/lib/roles";
import { cardInputSchema, deckUpdateSchema } from "@/lib/validation/flashcards";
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
// No saved page access: every section uses its registry defaults.
vi.mock("@/models/adminPageAccess", () => ({
  default: { findOne: () => ({ lean: () => Promise.resolve(null) }) },
}));

const staff = { userId: "aisha", name: "Aisha", canPublish: false, via: "web" as const };
const head = { userId: "maeve", name: "Maeve", canPublish: true, via: "web" as const };
const RUN = "run_aaaaaaaaaaaa";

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
        { id: "7.1.1", text: "describe what is meant by wave motion" },
        { id: "7.1.2", text: "understand and use the terms displacement and amplitude" },
      ],
    },
    { id: "8", title: "Superposition", points: [{ id: "8.1.1", text: "explain superposition" }] },
  ],
};

const card = (question: string, answer = "SECRET", extra: object = {}) => ({
  type: "basic",
  question,
  answer,
  points: ["7.1.1"],
  ...extra,
});

describe.skipIf(!enabled)("Writing cards through the agent (test database)", () => {
  let outlines: typeof import("../outlines");
  let cards: typeof import("../cards");
  let records: typeof import("../records");
  let service: typeof import("../../service");
  let getDeckForAgent: typeof import("../decks").getDeckForAgent;
  let cardVersion: typeof import("../../version").cardVersion;
  let reviewApi: typeof import("@/app/api/admin/flashcards/outlines/[id]/route");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Outline: typeof import("@/models/flashcardOutline").default;
  let Record: typeof import("@/models/flashcardCardRecord").default;
  let Run: typeof import("@/models/flashcardRun").default;
  let Subject: typeof import("@/models/resources2Data").default;

  const submit = async (extra: object = {}) =>
    outlines.submitOutline(
      RUN,
      z.object(outlines.outlineInput).parse({ ...OUTLINE, ...extra }),
    );
  const approved = async (extra: object = {}) => {
    const { outlineId } = await submit(extra);
    await outlines.reviewOutline(outlineId, { action: "approve", revision: 1, note: "" }, head);
    return outlineId;
  };
  const review = async (role: Role, id: string, body: object) => {
    session.current = {
      userId: "clerk_x",
      user: { email: "x@test.dev", name: "Xan", image: null },
      userData: { id: "x", roles: [role], isOwner: false },
    };
    const res = await reviewApi.POST(
      new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }),
      { params: Promise.resolve({ id }) },
    );
    return res.status;
  };

  const add = (deckId: string, outlineId: string, list: object[], runId = RUN) =>
    cards.addCardsForAgent({ runId, deckId, outlineId, cards: cards.newCardsInput.parse(list) });
  const edit = (deckId: string, outlineId: string, list: object[], runId = RUN) =>
    cards.updateCardsForAgent({
      runId,
      deckId,
      outlineId,
      cards: cards.cardEditsInput.parse(list),
    });
  const newDeck = async (outlineId: string, title = "Waves", topicId = "7") =>
    (await cards.createDeckForAgent({ outlineId, topicId, title, description: "" })).deckId;
  const staffDeck = (title: string, questions: string[], extra: object = {}) =>
    service.createDeck(
      {
        subject: SUBJECT,
        title,
        description: "",
        board: "",
        level: "",
        topic: "",
        source: "manual",
        cards: questions.map((question) =>
          cardInputSchema.parse({ type: "basic", question, answer: "SECRET" }),
        ),
        ...extra,
      },
      staff,
    );
  const act = async (id: string, action: "submit" | "publish", actor = head) =>
    service.runDeckAction(
      id,
      { action, revision: (await service.getDeck(id)).revision, note: "" },
      actor,
    );
  /** Whether each card of the deck counts as one staff wrote. */
  const staffFlags = async (deckId: string) => {
    const known = await records.getCardRecords(deckId);
    return (await service.getDeck(deckId)).cards.map((c) =>
      records.isStaffCard(known.get(c.id), cardVersion(c)),
    );
  };

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_MONGODB_URI;
    outlines = await import("../outlines");
    cards = await import("../cards");
    records = await import("../records");
    service = await import("../../service");
    ({ getDeckForAgent } = await import("../decks"));
    ({ cardVersion } = await import("../../version"));
    reviewApi = await import("@/app/api/admin/flashcards/outlines/[id]/route");
    Deck = (await import("@/models/flashcardDeck")).default;
    Outline = (await import("@/models/flashcardOutline")).default;
    Record = (await import("@/models/flashcardCardRecord")).default;
    Run = (await import("@/models/flashcardRun")).default;
    Subject = (await import("@/models/resources2Data")).default;
    await (await import("@/lib/mongodb")).default();
    await Promise.all([Deck.init(), Outline.init(), Record.init(), Run.init()]);
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await Subject.collection.insertOne({ slug: SUBJECT, subject: "Test physics" });
  });

  const clear = () =>
    Promise.all([Deck, Outline, Record, Run].map((model) => model.deleteMany({})));
  beforeEach(async () => {
    vi.restoreAllMocks();
    await clear();
  });
  afterAll(async () => {
    await Subject.collection.deleteOne({ slug: SUBJECT });
    await clear();
    await (await import("mongoose")).default.disconnect();
  });

  /* -------------------------------- Outlines ------------------------------- */

  it("refuses an outline that breaks a rule", async () => {
    const point = { id: "1", text: "x" };
    const topic = (id: string, points: object[] = [point]) => ({ id, title: "T", points });
    const cases: [object, RegExp][] = [
      [{ subject: "nope" }, /no subject/],
      [{ board: "IB" }, /board/],
      [{ level: "" }, /level/],
      [{ code: "" }, /code/],
      [{ years: "soon" }, /years/],
      [{ topics: [] }, /topics/],
      [{ topics: [topic("1", [])] }, /at least one point/],
      [{ topics: [{ ...topic("1"), title: "x".repeat(81) }] }, /title/],
      [{ topics: [topic("1"), topic("1", [{ id: "2", text: "y" }])] }, /Two topics/],
      [{ topics: [topic("1"), topic("2")] }, /Two points/],
      [{ topics: Array.from({ length: 61 }, (_, i) => topic(`${i}`)) }, /topics/],
      [
        { topics: [topic("1", Array.from({ length: 1501 }, (_, i) => ({ id: `${i}`, text: "x" })))] },
        /1500 points/,
      ],
      ...[
        "http://www.cambridgeinternational.org/a.pdf",
        "https://cambridgeinternational.org.evil.test/a.pdf",
        "https://evilcambridgeinternational.org/a.pdf",
        "https://x@www.cambridgeinternational.org/a.pdf",
        "https://www.aqa.org.uk/a.pdf",
        "not a link",
      ].map((sourceUrl): [object, RegExp] => [{ sourceUrl }, /own site/]),
    ];
    for (const [extra, message] of cases) {
      await expect(submit(extra), JSON.stringify(extra).slice(0, 80)).rejects.toThrow(message);
    }
    expect(await Outline.countDocuments()).toBe(0);
  });

  it("replaces a waiting or returned outline, but not an approved one", async () => {
    const { outlineId } = await submit();
    expect((await submit({ years: "2028" })).outlineId).toBe(outlineId);
    // The first version is no longer the one on file.
    const stale = { action: "approve", revision: 1 };
    expect(await review("admin", outlineId, stale)).toBe(409);

    expect(await review("admin", outlineId, { action: "send_back", revision: 2 })).toBe(400);
    const back = { action: "send_back", revision: 2, note: "7.2 is missing" };
    expect(await review("admin", outlineId, back)).toBe(200);
    expect(await outlines.getOutlineForAgent({ outlineId })).toMatchObject({
      status: "changes_requested",
      note: "7.2 is missing",
    });

    await submit();
    expect(await review("admin", outlineId, { action: "approve", revision: 3 })).toBe(200);
    expect(await Outline.findById(outlineId).lean()).toMatchObject({
      status: "approved",
      note: "",
      reviewedBy: { userId: "x", name: "Xan" },
    });
    await expect(submit({ years: "2030" })).rejects.toThrow(/can't be replaced/);
    await expect(submit({ code: " 9702 " })).rejects.toThrow(/can't be replaced/);
    expect((await submit({ code: "9703" })).outlineId).not.toBe(outlineId);
  });

  it("makes one outline when two runs submit the same one at once", async () => {
    const results = await Promise.all([submit(), submit(), submit()]);
    expect(new Set(results.map((result) => result.outlineId)).size).toBe(1);
    expect(await Outline.countDocuments()).toBe(1);
  });

  it("lets only owners and admins review", async () => {
    const { outlineId } = await submit();
    const body = { action: "approve", revision: 1 };
    for (const role of ["resource_staff", "resource_dep_head", "writer_dep_head"] as const) {
      expect(await review(role, outlineId, body), role).toBe(403);
    }
    expect(await review("owner", outlineId, body)).toBe(200);
    expect(await review("owner", "nope", body)).toBe(404);
  });

  it("finds outlines by id or syllabus", async () => {
    await expect(outlines.getOutlineForAgent({ subject: SUBJECT })).rejects.toThrow(/no outline/);
    const { outlineId } = await submit();
    const found = await outlines.getOutlineForAgent({ subject: SUBJECT, board: "CAIE", topicId: "8" });
    expect(found).toMatchObject({ outlineId, status: "pending", topics: [{ id: "8" }] });
    await submit({ level: "A2" });
    const many = await outlines.getOutlineForAgent({ subject: SUBJECT });
    expect(many).toMatchObject({ outlines: [{ level: "A2" }, { level: "AS" }] });
    expect(JSON.stringify(many)).not.toContain("wave motion");
    await expect(outlines.getOutlineForAgent({ outlineId, topicId: "99" })).rejects.toThrow(/no topic/);
  });

  it("shows a long outline without its points unless one topic is asked for", async () => {
    const points = Array.from({ length: 400 }, (_, i) => ({ id: `1.${i}`, text: "x".repeat(200) }));
    const { outlineId } = await submit({ topics: [{ id: "1", title: "Long", points }] });
    expect(await outlines.getOutlineForAgent({ outlineId })).toMatchObject({
      topics: [{ id: "1", pointCount: 400 }],
      more: expect.any(String),
    });
    const one = await outlines.getOutlineForAgent({ outlineId, topicId: "1" });
    expect(one).toMatchObject({ topics: [{ points: expect.any(Array) }] });
  });

  /* --------------------------------- Writing ------------------------------- */

  it("refuses to write before the outline is approved", async () => {
    const { outlineId } = await submit();
    const { id } = await staffDeck("Mixed", ["Q1"]);
    await expect(newDeck(outlineId)).rejects.toThrow(/waiting for a person/);
    await expect(add(id, outlineId, [card("Q2")])).rejects.toThrow(/waiting for a person/);
    const note = { action: "send_back" as const, revision: 1, note: "Wrong years" };
    await outlines.reviewOutline(outlineId, note, head);
    await expect(newDeck(outlineId)).rejects.toThrow(/Wrong years/);
    expect(await Deck.countDocuments()).toBe(1);
  });

  it("makes a draft deck from the outline, once", async () => {
    const outlineId = await approved();
    const id = await newDeck(outlineId);
    expect(await service.getDeck(id)).toMatchObject({
      subject: SUBJECT,
      board: "CAIE",
      level: "AS",
      topic: "Waves",
      source: "ai",
      status: "draft",
      cards: [],
      history: [{ type: "created", by: { userId: "agent:duet" }, via: "mcp" }],
    });
    await expect(newDeck(outlineId, "waves")).rejects.toThrow(new RegExp(id));
    await expect(newDeck(outlineId, "X", "99")).rejects.toThrow(/no topic/);
  });

  it("adds cards with their points, and tidies the maths", async () => {
    const outlineId = await approved();
    const deckId = await newDeck(outlineId);
    const result = await add(deckId, outlineId, [
      card("State the wave equation.", "\\(v = f\\lambda\\)", { points: ["7.1.1", "7.1.2"] }),
      { type: "cloze", text: "A wave carries {{c1::energy}}", points: ["7.1.1"] },
    ]);
    const deck = await getDeckForAgent(RUN, deckId);
    expect(deck.cards).toMatchObject([
      { answer: "$v = f\\lambda$", points: ["7.1.1", "7.1.2"] },
      { type: "cloze", points: ["7.1.1"] },
    ]);
    // The versions it returns can be used for an edit straight away.
    expect(result.cards).toEqual(
      deck.cards.map(({ number, cardId, version }) => ({ number, cardId, version })),
    );
    expect(await staffFlags(deckId)).toEqual([false, false]);
  });

  it("refuses the whole batch and names every bad card", async () => {
    const outlineId = await approved();
    const deckId = await newDeck(outlineId);
    await add(deckId, outlineId, [card("Define frequency.")]);
    const before = await Deck.findById(deckId).lean();

    const attempt = add(deckId, outlineId, [
      card("A fine question about amplitude?"),
      card("What is meant by frequency?"),
      card("Q $\\frac{$"),
      card("Another question?", "A", { points: ["9.9"] }),
    ]);
    await expect(attempt).rejects.toThrow(
      /Card 2, .*"Define frequency\." in "Waves"[^]*Card 3, question[^]*Card 4, points: 9\.9/,
    );
    await expect(attempt).rejects.not.toThrow(/Card 1|SECRET/);
    expect(await Deck.findById(deckId).lean()).toEqual(before);
    expect(await Record.countDocuments()).toBe(1);
  });

  it("compares within the board, decks without one, and live copies", async () => {
    const outlineId = await approved();
    const deckId = await newDeck(outlineId);
    await staffDeck("AQA waves", ["Define speed"], { board: "AQA" });
    await staffDeck("Any board", ["Define velocity"]);
    const live = await staffDeck("Live", ["Define amplitude"], { board: "CAIE" });
    await act(live.id, "publish");
    const kept = cardInputSchema.parse({ type: "basic", question: "Define phase", answer: "A" });
    await service.updateDeck(
      live.id,
      deckUpdateSchema.parse({ ...(await service.getDeck(live.id)), cards: [kept] }),
      staff,
    );

    await add(deckId, outlineId, [card("Define speed")]);
    await expect(add(deckId, outlineId, [card("Define velocity")])).rejects.toThrow(/Any board/);
    await expect(add(deckId, outlineId, [card("Define phase")])).rejects.toThrow(/Live/);
    await expect(add(deckId, outlineId, [card("Define amplitude")])).rejects.toThrow(/Live/);

    // A deck for every board is compared with all of them.
    const shared = await staffDeck("Shared", ["Q1"]);
    await expect(add(shared.id, outlineId, [card("Define speed")])).rejects.toThrow(/same thing/);
  });

  it("refuses an outline for another board or level, and a deck in review", async () => {
    const outlineId = await approved();
    const aqa = await staffDeck("AQA", ["Q1"], { board: "AQA" });
    const a2 = await staffDeck("A2", ["Q1"], { level: "A2" });
    for (const { id } of [aqa, a2]) {
      await expect(add(id, outlineId, [card("Q2")])).rejects.toThrow(/outline that matches/);
    }
    const open = await staffDeck("Open", ["Q5"]);
    await act(open.id, "submit", staff);
    await expect(add(open.id, outlineId, [card("Q6")])).rejects.toThrow(/in review/);
    const version = cardVersion((await service.getDeck(open.id)).cards[0]);
    const { cardIds } = open;
    await expect(
      edit(open.id, outlineId, [{ ...card("Q6"), cardId: cardIds[0], version }]),
    ).rejects.toThrow(/in review/);
  });

  /* --------------------------------- Editing ------------------------------- */

  it("edits cards in place, and leaves the live copy alone", async () => {
    const outlineId = await approved();
    const { id, cardIds } = await staffDeck("Staff", ["One", "Two", "Three"]);
    await act(id, "publish");
    const live = (await service.getDeck(id)).live;
    const { cards: shown } = await getDeckForAgent(RUN, id);
    expect(shown[1].points).toEqual([]);

    await edit(id, outlineId, [
      { ...card("Second", "B"), cardId: cardIds[1], version: shown[1].version },
    ]);
    const deck = await service.getDeck(id);
    expect(deck.cards.map((c) => c.id)).toEqual(cardIds);
    expect(deck.cards.map((c) => c.type === "basic" && c.question)).toEqual(["One", "Second", "Three"]);
    expect(deck.live).toEqual(live);
    expect(deck).toMatchObject({ status: "draft", isLive: true, source: "ai" });
    expect(deck.history.at(-1)).toMatchObject({ type: "cards_edited", note: "1 card", via: "mcp" });
    expect(await staffFlags(id)).toEqual([true, false, true]);
    expect((await getDeckForAgent(RUN, id)).cards[1].points).toEqual(["7.1.1"]);
  });

  it("refuses stale, missing, repeated and unchanged cards, saving none", async () => {
    const outlineId = await approved();
    const { id, cardIds } = await staffDeck("Staff", ["One", "Two"]);
    const { cards: shown } = await getDeckForAgent(RUN, id);
    const change = (i: number, question: string) => ({
      ...card(question),
      cardId: cardIds[i],
      version: shown[i].version,
    });
    const before = await Deck.findById(id).lean();
    const bad = { ...change(1, "B"), version: "old" };
    await expect(edit(id, outlineId, [change(0, "A"), bad])).rejects.toThrow(
      `Card ${cardIds[1]} has changed`,
    );
    await expect(
      edit(id, outlineId, [change(0, "A"), { ...bad, cardId: "gone" }]),
    ).rejects.toThrow(/Card gone is no longer/);
    await expect(edit(id, outlineId, [change(0, "A"), change(0, "B")])).rejects.toThrow(/twice/);
    await expect(edit(id, outlineId, [change(0, "One")])).rejects.toThrow(/same as it is now/);
    expect(await Deck.findById(id).lean()).toEqual(before);
  });

  it("lets a card keep its question while its answer changes", async () => {
    const outlineId = await approved();
    const { id, cardIds } = await staffDeck("Staff", ["Define speed"]);
    const { version } = (await getDeckForAgent(RUN, id)).cards[0];
    await edit(id, outlineId, [
      { ...card("Define speed", "Distance per unit time"), cardId: cardIds[0], version },
    ]);
    expect((await service.getDeck(id)).cards[0]).toMatchObject({ answer: "Distance per unit time" });
  });

  it("saves two edits to different cards at once, but only one to the same card", async () => {
    const { id, cardIds } = await staffDeck("Staff", ["One", "Two"]);
    const versions = (await service.getDeck(id)).cards.map(cardVersion);
    const change = (i: number, question: string) =>
      service.updateCards(
        id,
        [
          {
            cardId: cardIds[i],
            version: versions[i],
            card: cardInputSchema.parse({ type: "basic", question, answer: "A" }),
          },
        ],
        staff,
      );
    await Promise.all([change(0, "First"), change(1, "Second")]);
    expect((await service.getDeck(id)).cards).toMatchObject([
      { question: "First" },
      { question: "Second" },
    ]);

    versions[0] = cardVersion((await service.getDeck(id)).cards[0]);
    const results = await Promise.allSettled([change(0, "X"), change(0, "Y")]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  /* ------------------------------ Interruptions ----------------------------- */

  it("never leaves a Duet card looking like a staff card", async () => {
    const outlineId = await approved();
    const { id, cardIds } = await staffDeck("Staff", ["One"]);
    const { version } = (await getDeckForAgent(RUN, id)).cards[0];
    const lost = () => {
      throw new Error("connection lost");
    };

    // Stopped after the record, before the deck: the staff card is still theirs.
    const write = vi.spyOn(Deck, "updateOne").mockImplementationOnce(lost);
    await expect(
      edit(id, outlineId, [{ ...card("Edited"), cardId: cardIds[0], version }]),
    ).rejects.toThrow(/connection lost/);
    expect(await staffFlags(id)).toEqual([true]);
    write.mockImplementationOnce(lost);
    await expect(add(id, outlineId, [card("New")])).rejects.toThrow(/connection lost/);
    expect(await staffFlags(id)).toEqual([true]);
    write.mockRestore();

    // Couldn't save the record: nothing reaches the deck.
    vi.spyOn(Record, "updateOne").mockImplementationOnce(lost);
    await expect(add(id, outlineId, [card("New")])).rejects.toThrow(/connection lost/);
    expect((await service.getDeck(id)).cards).toHaveLength(1);

    // Trying again works, and both count as Duet's.
    await edit(id, outlineId, [{ ...card("Edited"), cardId: cardIds[0], version }]);
    await add(id, outlineId, [card("New")]);
    expect(await staffFlags(id)).toEqual([false, false]);

    // A person's later edit doesn't turn them into staff cards.
    const now = await service.getDeck(id);
    const longer = now.cards.map((c) => ({ ...c, explanation: "More" }));
    await service.updateDeck(id, deckUpdateSchema.parse({ ...now, cards: longer }), staff);
    expect(await staffFlags(id)).toEqual([false, false]);
  });

  it("forgets new cards the deck refused, and records of a deleted deck", async () => {
    const outlineId = await approved();
    const deckId = await newDeck(outlineId);
    const refused = vi.spyOn(Deck, "updateOne").mockResolvedValue({ matchedCount: 0 } as never);
    await expect(add(deckId, outlineId, [card("New")])).rejects.toThrow(/Someone else/);
    expect(await Record.countDocuments()).toBe(0);
    refused.mockRestore();

    await add(deckId, outlineId, [card("New")]);
    expect(await Record.countDocuments()).toBe(1);
    await service.deleteDeck(deckId, staff);
    expect(await Record.countDocuments()).toBe(0);
  });

  it("shows students only the known card fields", async () => {
    const outlineId = await approved();
    const deckId = await newDeck(outlineId);
    await add(deckId, outlineId, [
      card("One"),
      { type: "cloze", text: "Two {{c1::x}}", points: ["7.1.2"] },
    ]);
    await act(deckId, "publish");
    const { findLiveDeck } = await import("../../public");
    const live = await findLiveDeck(SUBJECT, "waves");
    expect(Object.keys(live!).sort()).toEqual(
      ["board", "cardCount", "cards", "description", "id", "level", "slug", "title", "topic"],
    );
    expect(live!.cards.map((c) => Object.keys(c).sort())).toEqual([
      ["answer", "explanation", "hint", "id", "question", "tags", "type"],
      ["explanation", "id", "tags", "text", "type"],
    ]);
    expect(JSON.stringify(live)).not.toMatch(/7\.1\.|run_|agent:duet/);
    expect(JSON.stringify(await Deck.findById(deckId).lean())).not.toContain("7.1.");
  });
});
