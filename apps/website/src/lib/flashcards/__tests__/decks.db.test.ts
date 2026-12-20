// Runs the deck workflow through the API against the local test Mongo
// (docker, port 27028). Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/flashcards
import type { Role } from "@/lib/roles";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
const enabled = process.env.RUN_DB_TESTS === "1";
const SUBJECT = "fc-test-physics";

const { session, revalidateDataTags } = vi.hoisted(() => ({
  session: { current: null as unknown },
  revalidateDataTags: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/csrf", () => ({ enforceSameOrigin: () => null }));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => session.current }));
vi.mock("@/lib/data-cache", () => ({ revalidateDataTags, cachedQuery: vi.fn() }));
// No saved page access: every section uses its registry defaults.
vi.mock("@/models/adminPageAccess", () => ({
  default: { findOne: () => ({ lean: () => Promise.resolve(null) }) },
}));

const as = (id: string, role: Role) => {
  session.current = {
    userId: `clerk_${id}`,
    user: { email: `${id}@test.dev`, name: id, image: null },
    userData: { id, roles: [role], isOwner: false },
  };
};
const asStaff = () => as("aisha", "resource_staff");
const asHead = () => as("maeve", "resource_dep_head");

const q = (question: string, extra = {}) => ({ type: "basic", question, answer: "A", ...extra });

describe.skipIf(!enabled)("Flashcard decks (test database)", () => {
  let decksApi: typeof import("@/app/api/admin/flashcards/decks/route");
  let deckApi: typeof import("@/app/api/admin/flashcards/decks/[id]/route");
  let cardsApi: typeof import("@/app/api/admin/flashcards/decks/[id]/cards/route");
  let actionApi: typeof import("@/app/api/admin/flashcards/decks/[id]/action/route");
  let Deck: typeof import("@/models/flashcardDeck").default;
  let Subject: typeof import("@/models/resources2Data").default;

  const request = (method: string, body?: unknown, query = "") =>
    new Request(`http://localhost/api/admin/flashcards${query}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

  const create = async (body: object = {}) => {
    const res = await decksApi.POST(
      request("POST", { subject: SUBJECT, title: "Waves", cards: [q("1"), q("2")], ...body }),
    );
    // A 403 for the whole section is plain text.
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const read = async (id: string) => (await deckApi.GET(request("GET"), ctx(id))).json();
  const act = async (id: string, action: string, extra: object = {}) => {
    const { revision } = await read(id);
    const res = await actionApi.POST(request("POST", { action, revision, ...extra }), ctx(id));
    return { status: res.status, body: await res.json() };
  };
  const save = async (id: string, patch: object = {}) => {
    const deck = await read(id);
    const { subject, title, description, board, level, topic, revision, cards } = deck;
    const res = await deckApi.PATCH(
      request("PATCH", { subject, title, description, board, level, topic, revision, cards, ...patch }),
      ctx(id),
    );
    return { status: res.status, body: await res.json() };
  };

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_MONGODB_URI;
    decksApi = await import("@/app/api/admin/flashcards/decks/route");
    deckApi = await import("@/app/api/admin/flashcards/decks/[id]/route");
    cardsApi = await import("@/app/api/admin/flashcards/decks/[id]/cards/route");
    actionApi = await import("@/app/api/admin/flashcards/decks/[id]/action/route");
    Deck = (await import("@/models/flashcardDeck")).default;
    Subject = (await import("@/models/resources2Data")).default;
    await (await import("@/lib/mongodb")).default();
    await Deck.init();
    for (const slug of [SUBJECT, `${SUBJECT}-2`]) {
      await Subject.collection.deleteOne({ slug });
      await Subject.collection.insertOne({ slug, subject: `Test ${slug}` });
    }
  });

  beforeEach(async () => {
    await Deck.deleteMany({});
    revalidateDataTags.mockClear();
    asStaff();
  });

  afterAll(async () => {
    await Deck?.deleteMany({});
    await Subject?.collection.deleteMany({ slug: /^fc-test/ });
    await (await import("mongoose")).default.disconnect();
  });

  it("goes from draft to review to changes to live", async () => {
    const { status, body } = await create();
    expect(status).toBe(201);
    expect((await act(body.id, "publish")).status).toBe(403);
    expect((await act(body.id, "submit")).status).toBe(200);
    expect((await save(body.id, { title: "Nope" })).status).toBe(403);

    asHead();
    expect((await act(body.id, "request_changes")).status).toBe(400);
    expect((await act(body.id, "request_changes", { note: "Fix card 2" })).status).toBe(200);

    asStaff();
    expect((await read(body.id)).reviewNote).toBe("Fix card 2");
    expect((await save(body.id, { title: "Waves 2" })).status).toBe(200);
    expect((await act(body.id, "submit")).status).toBe(200);

    asHead();
    revalidateDataTags.mockClear();
    expect((await act(body.id, "publish")).body.status).toBe("published");
    expect(revalidateDataTags).toHaveBeenCalledWith("flashcards");

    const deck = await read(body.id);
    expect(deck).toMatchObject({ status: "published", slug: "waves-2", reviewNote: "" });
    expect(deck.live.cards).toHaveLength(2);
    expect(deck.history.map((e: { type: string }) => e.type)).toEqual([
      "created",
      "submitted",
      "changes_requested",
      "submitted",
      "published",
    ]);
  });

  it("keeps edits to a live deck hidden until they're approved", async () => {
    asHead();
    const { body } = await create();
    await act(body.id, "publish");

    asStaff();
    const before = await read(body.id);
    await save(body.id, {
      title: "New title",
      cards: [{ ...before.cards[0], question: "Edited" }, q("3")],
    });
    const after = await read(body.id);
    expect(after).toMatchObject({ status: "draft", isLive: true, slug: "waves", title: "New title" });
    expect(after.live).toMatchObject({ title: "Waves" });
    expect(after.live.cards[0].question).toBe("1");
    // The edited card keeps its id, so progress on it survives.
    expect(after.cards[0].id).toBe(before.cards[0].id);

    expect((await act(body.id, "discard")).status).toBe(200);
    const reverted = await read(body.id);
    expect(reverted).toMatchObject({ status: "published", title: "Waves" });
    expect(reverted.cards).toEqual(before.cards);
  });

  it("shows students only what's published", async () => {
    const { countLiveDecks, findLiveDeck, findLiveDecks } = await import("../public");
    asHead();
    await create({ title: "Draft" });
    const { body } = await create({ topic: "Waves" });
    expect(await findLiveDecks(SUBJECT)).toEqual([]);
    expect(await findLiveDeck(SUBJECT, "waves")).toBeNull();

    await act(body.id, "publish");
    await save(body.id, { title: "Unapproved", cards: [q("secret")] });
    expect(await countLiveDecks()).toEqual({ [SUBJECT]: 1 });
    expect(await findLiveDecks(SUBJECT)).toEqual([
      { slug: "waves", title: "Waves", description: "", board: "", level: "", topic: "Waves", cardCount: 2 },
    ]);
    const live = await findLiveDeck(SUBJECT, "waves");
    expect(live?.cards.map((card) => card.type === "basic" && card.question)).toEqual(["1", "2"]);

    await act(body.id, "unpublish");
    expect(await countLiveDecks()).toEqual({});
    expect(await findLiveDeck(SUBJECT, "waves")).toBeNull();
  });

  it("refuses stale saves and approvals", async () => {
    const { body } = await create();
    const { revision } = await read(body.id);
    await save(body.id, { title: "First" });
    expect((await save(body.id, { title: "Second", revision })).status).toBe(409);

    await act(body.id, "submit");
    asHead();
    const seen = (await read(body.id)).revision;
    await save(body.id, { title: "Changed after the reviewer looked" });
    const res = await actionApi.POST(
      request("POST", { action: "publish", revision: seen }),
      ctx(body.id),
    );
    expect(res.status).toBe(409);
    expect((await read(body.id)).live).toBeNull();
  });

  it("replaces ids it didn't hand out", async () => {
    const { body } = await create({ cards: [q("1", { id: "mine" })] });
    const [card] = (await read(body.id)).cards;
    expect(card.id).not.toBe("mine");
    expect(body.cardIds).toEqual([card.id]);
    const saved = await save(body.id, { cards: [card, { ...card }] });
    expect(saved.body.cardIds[0]).toBe(card.id);
    expect(saved.body.cardIds[1]).not.toBe(card.id);
  });

  it("drops images from other sites and says so", async () => {
    const { body } = await create({ cards: [q("Look ![x](https://x.test/a.png)")] });
    expect(body.warnings).toHaveLength(1);
    expect((await read(body.id)).cards[0].question).toBe("Look");
    expect((await create({ cards: [q("![x](https://x.test/a.png)")] })).status).toBe(400);
  });

  it("adds cards at the same time without losing any", async () => {
    const { body } = await create({ cards: [] });
    const results = await Promise.all(
      ["a", "b", "c"].map((name) =>
        cardsApi.POST(request("POST", { cards: [q(name)], source: "ai" }), ctx(body.id)),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    const deck = await read(body.id);
    expect(deck.cards.map((c: { question: string }) => c.question).sort()).toEqual(["a", "b", "c"]);
    expect(deck).toMatchObject({ source: "ai", cardCount: 3 });
  });

  it("takes an Anki file as the importer sends it, split into decks that fit", async () => {
    const { readFileSync } = await import("node:fs");
    const { default: initSqlJs } = await import("sql.js");
    const { openAnkiPackage } = await import("../import/anki/package");
    const { checkCards, splitDeck } = await import("../import/cards");
    const { uploadImages } = await import("../import/run");

    const file = readFileSync(`${__dirname}/../import/__tests__/fixtures/modern.apkg`);
    const anki = openAnkiPackage(new Uint8Array(file), await initSqlJs());
    const [biology] = anki.convert([anki.summary.decks[0].id], {});
    const ready = checkCards(biology.cards, "x").filter((card) => !card.issue);
    const cards = await uploadImages(
      ready.map((item) => item.card),
      async () => "/flashcard_images/0123456789abcdef.png",
      new Map(),
    );
    const { status, body } = await create({
      title: biology.title,
      cards,
      source: "import",
    });
    expect([status, body.warnings]).toEqual([201, []]);
    const deck = await read(body.id);
    expect(deck).toMatchObject({
      status: "draft",
      source: "import",
      cardCount: ready.length,
    });
    expect(deck.cards.map(({ id: _id, ...card }: { id: string }) => card)).toEqual(cards);

    // The client's size estimate must never let through a deck the server refuses.
    const big = Array.from({ length: 620 }, (_, i) => ({
      card: { ...cards[0], explanation: `${i} ${"é\n".repeat(900)}` },
    }));
    for (const part of splitDeck(big)) {
      expect(
        (
          await create({
            cards: part.map((item) => item.card),
            source: "import",
          })
        ).status,
      ).toBe(201);
    }
  });

  it("gives decks with the same title different addresses, per subject", async () => {
    const [a, b] = await Promise.all([create(), create()]);
    const slugs = [(await read(a.body.id)).slug, (await read(b.body.id)).slug].sort();
    expect(slugs).toEqual(["waves", "waves-2"]);
    const elsewhere = await create({ subject: `${SUBJECT}-2` });
    expect((await read(elsewhere.body.id)).slug).toBe("waves");
    expect((await create({ subject: "not-a-subject" })).status).toBe(400);
  });

  it("protects live decks from deletion by staff", async () => {
    const { body } = await create();
    asHead();
    await act(body.id, "publish");
    asStaff();
    expect((await deckApi.DELETE(request("DELETE", {}), ctx(body.id))).status).toBe(403);
    expect((await act(body.id, "unpublish")).status).toBe(403);
    asHead();
    expect((await act(body.id, "unpublish")).status).toBe(200);
    expect((await deckApi.DELETE(request("DELETE", {}), ctx(body.id))).status).toBe(200);
    expect((await deckApi.GET(request("GET"), ctx(body.id))).status).toBe(404);
  });

  it("lists by view and search, and keeps other roles out", async () => {
    const { body } = await create({ title: "Optics (new)", topic: "Light" });
    await create({ title: "Forces" });
    await act(body.id, "submit");
    const list = async (query: string) =>
      (await (await decksApi.GET(request("GET", undefined, query))).json()).data.map(
        (d: { title: string }) => d.title,
      );
    expect(await list("?view=review")).toEqual(["Optics (new)"]);
    expect(await list("?view=draft")).toEqual(["Forces"]);
    expect(await list("?q=optics%20(")).toEqual(["Optics (new)"]);
    expect(await list("?q=light")).toEqual(["Optics (new)"]);

    as("sam", "writer");
    expect((await decksApi.GET(request("GET"))).status).toBe(403);
    expect((await create()).status).toBe(403);
  });
});
