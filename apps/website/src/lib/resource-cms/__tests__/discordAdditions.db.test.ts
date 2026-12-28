// Runs Discord /add-resource against the local test Mongo (docker, port 27028),
// alongside the CMS's draft and review flow. Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/resource-cms
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
const enabled = process.env.RUN_DB_TESTS === "1";
const { revalidateDataTags } = vi.hoisted(() => ({ revalidateDataTags: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/data-cache", () => ({ revalidateDataTags }));

const SECRET = "test-secret";
const SLUG = "discord-test";
const MO = { id: "111111", username: "mo" };
const STAFF = { userId: "0000000000000000000000a1", email: "a@test.dev", name: "Aisha" };
const HEAD = { userId: "0000000000000000000000c3", email: "head@test.dev", name: "Maeve" };

const note = (n: number) => ({ title: `Chapter ${n}`, link: `https://example.com/ch${n}`, source: "", tags: [] as string[] });
const sections = (notes: unknown[]) => ({
  syllabus: [], notes, worksheets: [], tools: [], books: [], youtubeChannel: [], youtubePlaylist: [],
});

describe.skipIf(!enabled)("Discord resource additions (test database)", () => {
  let listRoute: typeof import("@/app/api/discord/resources/route");
  let actionRoute: typeof import("@/app/api/discord/resources/[id]/[action]/route");
  let cms: typeof import("@/lib/data/admin/resource-cms");
  let requests: typeof import("@/lib/data/admin/resource-change-requests");
  let m: Record<"Page" | "Request" | "Event" | "Revision" | "Addition" | "User", typeof import("@/models/resources2Data").default>;

  const post = (body: unknown, secret: string | null = SECRET) =>
    new Request("http://localhost/api/discord/resources", {
      method: "POST",
      headers: secret ? { "x-internal-bot-secret": secret } : {},
      body: JSON.stringify(body),
    });
  const prepare = async (values: Record<string, string>, over: Record<string, unknown> = {}) => {
    const res = await listRoute.POST(post({ slug: SLUG, section: "notes", values, actor: MO, ...over }));
    return { status: res.status, body: await res.json() };
  };
  const act = async (id: string, action: string, actor = MO, secret: string | null = SECRET) => {
    const res = await actionRoute.POST(post({ actor }, secret), { params: Promise.resolve({ id, action }) });
    return { status: res.status, body: await res.json() };
  };
  const NEW = { title: "New notes", link: "https://example.com/new" };
  const add = async (values: Record<string, string> = NEW) => {
    const { status, body } = await prepare(values);
    expect(status).toBe(200);
    expect(await act(body.id, "publish")).toMatchObject({ status: 200 });
    return body.id as string;
  };
  type Doc = { notes: { title: string }[]; books: unknown[]; draft?: { notes: { title: string }[]; books?: unknown[] }; hasUnpublishedChanges: boolean };
  const page = async () => (await m.Page.findOne({ slug: SLUG }).lean<Doc>())!;
  const titles = (items: { title: string }[] = []) => items.map((n) => n.title);
  const saveDraft = (notes: unknown[]) =>
    cms.saveResourceCMSDraft(SLUG, sections(notes) as never, { actor: STAFF });

  async function clearAll() {
    await m.Page.collection.deleteMany({ slug: SLUG });
    await Promise.all([m.Request, m.Event, m.Revision, m.Addition].map((x) => x.deleteMany({ slug: SLUG })));
    await m.User.collection.deleteMany({ discordUserId: MO.id });
  }
  const seed = (extra: Record<string, unknown> = {}) =>
    m.Page.collection.insertOne({
      subject: "Testing", slug: SLUG, ...sections([note(1), note(2)]),
      publishedAt: new Date(Date.now() - 60_000), hasUnpublishedChanges: false, ...extra,
    });

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_MONGODB_URI;
    process.env.INTERNAL_BOT_SECRET = SECRET;
    const conn = await (await import("@/lib/mongodb")).default();
    expect([conn.connection.host, conn.connection.port]).toEqual(["127.0.0.1", 27028]);
    listRoute = await import("@/app/api/discord/resources/route");
    actionRoute = await import("@/app/api/discord/resources/[id]/[action]/route");
    cms = await import("@/lib/data/admin/resource-cms");
    requests = await import("@/lib/data/admin/resource-change-requests");
    m = {
      Page: (await import("@/models/resources2Data")).default,
      Request: (await import("@/models/resourceChangeRequest")).default,
      Event: (await import("@/models/resourceChangeRequestEvent")).default,
      Revision: (await import("@/models/resourceCmsRevision")).default,
      Addition: (await import("@/models/discordResourceAddition")).default,
      User: (await import("@/models/userData")).default,
    } as typeof m;
  });
  beforeEach(async () => {
    revalidateDataTags.mockClear();
    await clearAll();
    await seed();
  });
  afterAll(async () => {
    if (!enabled) return;
    await clearAll();
    await (await import("mongoose")).default.disconnect();
  });

  it("answers only the bot", async () => {
    for (const secret of [null, "wrong"]) {
      expect((await listRoute.POST(post({}, secret))).status).toBe(401);
      expect((await act("0000000000000000000000ff", "publish", MO, secret)).status).toBe(401);
      expect((await listRoute.GET(post({}, secret))).status).toBe(401);
    }
    const { subjects } = await (await listRoute.GET(post({}))).json();
    expect(subjects).toContainEqual({ slug: SLUG, subject: "Testing" });
  });

  it("changes nothing until publish, then adds exactly one item and records it", async () => {
    const { body } = await prepare({ ...NEW, tags: "a, b" });
    expect(body).toMatchObject({ subject: "Testing", sectionLabel: "Notes", alsoIn: [] });
    expect(titles((await page()).notes)).toEqual(["Chapter 1", "Chapter 2"]);

    expect((await act(body.id, "publish")).body).toMatchObject({ slug: SLUG, title: "New notes" });
    expect(titles((await page()).notes)).toEqual(["Chapter 1", "Chapter 2", "New notes"]);
    expect(revalidateDataTags).toHaveBeenCalledWith("resources", `resource:${SLUG}`);

    const revision = await m.Revision.findOne({ slug: SLUG, kind: "edit" }).lean<Record<string, unknown>>();
    expect(revision).toMatchObject({
      action: "publish", message: "Added from Discord by @mo",
      actor: { userId: "discord:111111", email: "@mo (Discord)" },
    });
    expect(await m.Event.countDocuments({ slug: SLUG, type: "published_directly" })).toBe(1);
    expect((await m.Addition.findById(body.id).lean<{ expiresAt?: Date }>())?.expiresAt).toBeUndefined();
  });

  it("credits the linked website account", async () => {
    await m.User.collection.insertOne({ email: "mo@test.dev", name: "Mo", discordUserId: MO.id });
    await add();
    const revision = await m.Revision.findOne({ slug: SLUG, kind: "edit" }).lean<{ actor: unknown }>();
    expect(revision?.actor).toMatchObject({ email: "mo@test.dev" });
  });

  it("keeps staff's unfinished draft private, and the item survives when they publish it", async () => {
    await saveDraft([note(1), note(2), note(3)]);
    await add();
    let doc = await page();
    expect(titles(doc.notes)).toEqual(["Chapter 1", "Chapter 2", "New notes"]);
    expect(titles(doc.draft!.notes)).toEqual(["Chapter 1", "Chapter 2", "Chapter 3", "New notes"]);
    expect(doc.hasUnpublishedChanges).toBe(true);

    const snapshot = await cms.getResourceCMSDocSnapshot(SLUG);
    await cms.publishResourceCMSDraft(SLUG, cms.resolveCMSDraft(snapshot!), HEAD);
    doc = await page();
    expect(titles(doc.notes)).toEqual(["Chapter 1", "Chapter 2", "Chapter 3", "New notes"]);
  });

  it("doesn't start a lopsided draft where the draft follows the live page", async () => {
    await add();
    expect((await page()).draft?.notes ?? []).toEqual([]);

    await clearAll();
    const { books: _books, ...partial } = sections([note(9)]);
    await seed({ books: [{ title: "Old book", buy: "https://a.test/old" }], draft: partial });
    const { body } = await prepare({ title: "Book", buy: "https://a.test/book" }, { section: "books" });
    expect((await act(body.id, "publish")).status).toBe(200);
    const doc = await cms.getResourceCMSDocSnapshot(SLUG);
    expect(titles(cms.resolveCMSDraft(doc!).books)).toEqual(["Old book", "Book"]);
  });

  it("survives approving a request that was already in review, without claiming the item", async () => {
    await saveDraft([note(1), note(3)]);
    const { number } = await requests.submitChangeRequest({ slug: SLUG, title: "Edit", description: "", actor: STAFF });
    const before = (await requests.getChangeRequestDetail(number))!;
    await add();
    const after = (await requests.getChangeRequestDetail(number))!;

    expect(after.changes).toEqual(before.changes);
    expect(after.draftDiffers).toBe(false);
    expect(after.approvingAt).toBeNull();
    expect(after.events.at(-1)).toMatchObject({ type: "comment" });
    // A reviewer with the old version open has to refresh first.
    await expect(
      requests.approveChangeRequest({ number, expectedHash: before.proposedHash, note: "", actor: HEAD }),
    ).rejects.toMatchObject({ code: "stale" });

    await requests.approveChangeRequest({ number, expectedHash: after.proposedHash, note: "", actor: HEAD });
    expect(titles((await page()).notes)).toEqual(["Chapter 1", "Chapter 3", "New notes"]);
    expect((await requests.getChangeRequestDetail(number))!.changes).toEqual(before.changes);
  });

  it.each([
    ["worksheets", { title: "W", link: "https://a.test/w" }],
    ["syllabus", { title: "S", board: "AQA", link: "https://a.test/s" }],
    ["tools", { name: "T", url: "https://a.test/t" }],
    ["books", { title: "B", buy: "https://a.test/b" }],
    ["youtubeChannel", { channel: "C", channelUrl: "https://a.test/c" }],
    ["youtubePlaylist", { title: "P", playlistUrl: "https://a.test/p", type: "video" }],
  ])("keeps an open request approvable after adding to %s", async (section, values) => {
    await saveDraft([note(1), note(3)]);
    const { number } = await requests.submitChangeRequest({ slug: SLUG, title: "Edit", description: "", actor: STAFF });
    const { body } = await prepare(values as Record<string, string>, { section });
    expect((await act(body.id, "publish")).status).toBe(200);
    const { proposedHash, draftDiffers } = (await requests.getChangeRequestDetail(number))!;
    expect(draftDiffers).toBe(false);
    await requests.approveChangeRequest({ number, expectedHash: proposedHash, note: "", actor: HEAD });
    expect(((await page()) as unknown as Record<string, unknown[]>)[section]).toHaveLength(1);
  });

  it("undo during a review leaves the request as it was", async () => {
    await saveDraft([note(1), note(3)]);
    const { number } = await requests.submitChangeRequest({ slug: SLUG, title: "Edit", description: "", actor: STAFF });
    const before = (await requests.getChangeRequestDetail(number))!;
    const id = await add();
    expect((await act(id, "undo")).status).toBe(200);
    const after = (await requests.getChangeRequestDetail(number))!;
    expect(after.proposedHash).toBe(before.proposedHash);
    expect(after.draftDiffers).toBe(false);
  });

  it("waits while a request is being approved, and can then be retried", async () => {
    await saveDraft([note(1)]);
    await requests.submitChangeRequest({ slug: SLUG, title: "Edit", description: "", actor: STAFF });
    await m.Request.updateOne({ slug: SLUG }, { $set: { approvingAt: new Date() } });
    const { body } = await prepare(NEW);
    expect(await act(body.id, "publish")).toMatchObject({ status: 409, body: { error: expect.stringMatching(/right now/) } });
    await m.Request.updateOne({ slug: SLUG }, { $set: { approvingAt: null } });
    expect((await act(body.id, "publish")).status).toBe(200);
  });

  it("refuses duplicates and points out the link elsewhere on the page", async () => {
    const dup = await prepare({ title: "Again", link: "http://www.example.com/ch1/" });
    expect(dup).toMatchObject({ status: 409, body: { error: 'That link is already under Notes as "Chapter 1".' } });
    const other = await prepare({ title: "Sheet", link: "https://example.com/ch1" }, { section: "worksheets" });
    expect(other.body.alsoIn).toEqual(["Notes: Chapter 1"]);
  });

  it("publishes once when two people add the same link, or one presses twice", async () => {
    const [a, b] = [await prepare(NEW), await prepare(NEW)];
    const results = await Promise.all([act(a.body.id, "publish"), act(a.body.id, "publish"), act(b.body.id, "publish")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(titles((await page()).notes).filter((t) => t === "New notes")).toHaveLength(1);
  });

  it("undoes only the added item, once, and only for the person who added it", async () => {
    await saveDraft([note(1), note(2), note(3)]);
    const id = await add();
    expect((await act(id, "undo", { id: "222222", username: "other" })).status).toBe(409);
    expect((await act(id, "undo")).status).toBe(200);
    const doc = await page();
    expect(titles(doc.notes)).toEqual(["Chapter 1", "Chapter 2"]);
    expect(titles(doc.draft!.notes)).toEqual(["Chapter 1", "Chapter 2", "Chapter 3"]);
    expect((await act(id, "undo")).status).toBe(409);
  });

  it("won't undo something that has been edited since", async () => {
    const id = await add();
    await m.Page.updateOne({ slug: SLUG, "notes.title": "New notes" }, { $set: { "notes.$.title": "Renamed" } });
    expect(await act(id, "undo")).toMatchObject({ status: 409, body: { error: expect.stringMatching(/edited or removed/) } });
    expect(titles((await page()).notes)).toContain("Renamed");
  });

  it("leaves a staff member's own draft copy alone on undo", async () => {
    await saveDraft([note(1), note(2), { ...note(3), ...NEW }]);
    const id = await add();
    expect(titles((await page()).draft!.notes)).toEqual(["Chapter 1", "Chapter 2", "New notes"]);
    await act(id, "undo");
    const doc = await page();
    expect(titles(doc.notes)).toEqual(["Chapter 1", "Chapter 2"]);
    expect(titles(doc.draft!.notes)).toEqual(["Chapter 1", "Chapter 2", "New notes"]);
  });

  it("rejects expired previews, bad ids, bad sections and unknown subjects", async () => {
    const { body } = await prepare(NEW);
    await m.Addition.updateOne({ _id: body.id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await act(body.id, "publish")).status).toBe(409);
    expect((await act("nope", "publish")).status).toBe(404);
    expect((await act(body.id, "delete")).status).toBe(404);
    expect((await prepare(NEW, { section: "draft" })).status).toBe(400);
    expect((await prepare(NEW, { slug: "nope" })).status).toBe(404);
  });
});
