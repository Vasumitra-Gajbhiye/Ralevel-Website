// Needs a disposable database:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/content/__tests__/content
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../../practice/__tests__/db-helpers";
import { ContentError } from "../errors";
import { itemId } from "../seeds";
import type { ItemRef } from "../store";
import { liveRevision, type Item, type QuestionBody } from "../types";
import { approve, discardDraft, hideItem, requestChanges, restore, saveDraft, showItem, submit } from "../workflow";
import { at, reviewer, writer } from "./helpers";

const enabled = process.env.RUN_DB_TESTS === "1";
const spy = vi.hoisted(() => ({ expire: vi.fn(), revalidate: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: (_key: string[], fn: () => Promise<unknown>) => fn(), expireDataTags: spy.expire, revalidateDataTags: spy.revalidate }));

const KEY = "cambridge/physics/9702/2025-2027" as const;
// A multiple-choice question: one revision in the code, so the steps below start from revision 1.
const ref: ItemRef = { course: KEY, kind: "question", topicId: "2.1", ref: "p21-swimmer" };
/** A typed-number question. The code holds two revisions of it: the second states how it is marked. */
const numeric: ItemRef = { ...ref, ref: "p21-cyclist" };
/** Every change gets its own time, so a cached text can never belong to another test. */
let tick = 0;
const now = () => at(1000 + ++tick);

describe.skipIf(!enabled)("course content (test database)", () => {
  let store: typeof import("../store");
  let live: typeof import("../live");
  let items: mongoose.Collection;

  const change = (version: number, run: (item: Item) => Item) => store.changeItem(ref, version, run);
  const stored = () => items.findOne({ _id: itemId(KEY, "question", ref.ref, "2.1") } as never) as Promise<Item | null>;
  const question = async (id = ref.ref) => {
    const course = await live.liveCourse((await import("../../registry")).findEntry(KEY)!);
    return course.banks.flatMap((b) => b.questions).filter((q) => q.id === id);
  };
  const edit = (item: Item, prompt: string) => {
    const body = { ...(item.revisions[0].body as QuestionBody), prompt };
    return submit(item, writer, { body }, now());
  };

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    store = await import("../store");
    live = await import("../live");
    items = mongoose.connection.collection("courseitems");
  });

  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    await items.deleteMany({});
    spy.expire.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    if (items) await items.deleteMany({});
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });

  it("copies the seed on the first change, and keeps the first draft as revision 1", async () => {
    expect(await stored()).toBeNull();
    const next = await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
    const row = await stored();
    expect(row).toMatchObject({ version: 1, kind: "question", ref: ref.ref, topicId: "2.1", approvals: [{ revision: 1 }], review: null });
    expect(row?.revisions).toHaveLength(1);
    expect(row?.revisions[0]).toMatchObject({ revision: 1, origin: "code" });
    expect(next.version).toBe(1);
    expect(await items.countDocuments()).toBe(1);
  });

  it("refuses a change made on a page opened before someone else's", async () => {
    await change(0, (item) => saveDraft(item, writer, { body: item.revisions[0].body }, now()));
    const error = await change(0, (item) => saveDraft(item, reviewer, { body: item.revisions[0].body }, now())).catch((e) => e);
    expect(error).toBeInstanceOf(ContentError);
    expect(error).toMatchObject({ status: 409, code: "stale" });
    await expect(change(7, (item) => hideItem(item, writer, { reason: "x" }, now()))).rejects.toMatchObject({ code: "stale" });
    expect((await stored())?.version).toBe(1);
  });

  it("refuses an item that doesn't exist", async () => {
    await expect(store.changeItem({ ...ref, ref: "nope" }, 0, (i) => i)).rejects.toMatchObject({ status: 404 });
  });

  it("leaves one winner when two changes start from a new item", async () => {
    const run = (user: typeof writer) => change(0, (item) => saveDraft(item, user, { body: item.revisions[0].body, note: user.name }, now()));
    const results = await Promise.allSettled([run(writer), run(reviewer)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ code: "stale" });
    const winner = (results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<Item>).value;
    const row = await stored();
    expect(row?.version).toBe(1);
    expect(row?.draft?.note).toBe(winner.draft?.note);
    expect(await items.countDocuments()).toBe(1);
  });

  it("leaves one winner when two changes start from the same saved version", async () => {
    await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
    const run = (reason: string) => change(1, (item) => hideItem(item, writer, { reason }, now()));
    const results = await Promise.allSettled([run("a"), run("b")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: { code: "stale" } });
    const row = await stored();
    expect(row?.version).toBe(2);
    expect(row?.hidden).toHaveLength(1);
  });

  it("drops a new question that was written and then discarded", async () => {
    const fresh = { ...ref, ref: "p21-brand-new" };
    const body = { ...((await store.getItem(ref))!.revisions[0].body as QuestionBody), prompt: "New" };
    await store.changeItem(fresh, 0, (item) => saveDraft(item, writer, { body }, now()), { create: true });
    expect(await items.countDocuments({ ref: fresh.ref })).toBe(1);
    await store.changeItem(fresh, 1, (item) => discardDraft(item, writer, now()));
    expect(await items.countDocuments({ ref: fresh.ref })).toBe(0);
  });

  describe("what students get", () => {
    it("starts as our first draft, not approved", async () => {
      expect(await question()).toMatchObject([{ revision: 1, review: { status: "unverified" } }]);
    });

    it("shows an approval straight away, and an edit only once it is approved", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      expect(await question()).toMatchObject([{ revision: 1, review: { status: "approved", reviewer: reviewer.name } }]);
      const first = (await question())[0].prompt;
      await change(1, (item) => edit(item, "A better prompt"));
      expect((await question()).map((q) => [q.revision, q.prompt])).toEqual([[1, first]]);
      await change(2, (item) => approve(item, reviewer, { revision: 2 }, now()));
      expect((await question()).map((q) => [q.revision, q.prompt])).toEqual([[1, first], [2, "A better prompt"]]);
    });

    it("withdraws a hidden question at once, and serves it again when shown", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      await change(1, (item) => hideItem(item, writer, { reason: "wrong answer" }, now()));
      expect(await question()).toMatchObject([{ revision: 1, withdrawn: { reason: "wrong answer" } }]);
      await change(2, (item) => showItem(item, reviewer, { note: "right" }, now()));
      expect((await question())[0]).not.toHaveProperty("withdrawn");
    });

    it("serves a restored revision as the newest, with the older ones findable", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      const first = (await question())[0].prompt;
      await change(1, (item) => edit(item, "Second"));
      await change(2, (item) => approve(item, reviewer, { revision: 2 }, now()));
      await change(3, (item) => restore(item, reviewer, { revision: 1, note: "back" }, now()));
      expect((await question()).map((q) => [q.revision, q.prompt])).toEqual([[1, first], [2, "Second"], [3, first]]);
      expect(liveRevision((await stored())!)).toBe(3);
    });

    it("hides an older revision with a later one that was hidden", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      await change(1, (item) => edit(item, "Second"));
      await change(2, (item) => approve(item, reviewer, { revision: 2 }, now()));
      await change(3, (item) => hideItem(item, writer, { reason: "bad" }, now()));
      expect((await question()).map((q) => !!q.withdrawn)).toEqual([true, true]);
    });

    it("never carries the staff-only sum", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      await store.changeItem(numeric, 0, (item) => approve(item, reviewer, { revision: 2 }, now()));
      expect(JSON.stringify((await live.liveCourse((await import("../../registry")).findEntry(KEY)!)).banks)).not.toMatch(/"sum":/);
    });
  });

  // Phase 7.5.2: every typed-number question has a second revision in the code that states its marking rule.
  describe("a question whose marking rule was restated", () => {
    const answers = async () => (await question(numeric.ref)).map((q) => [q.revision, (q as { answer: { marking?: unknown; tolerance?: number } }).answer]);

    it("serves both revisions until someone acts, the newer one stating the rule", async () => {
      expect(await answers()).toMatchObject([
        [1, { tolerance: expect.any(Number) }],
        [2, { marking: { rule: "exact" } }],
      ]);
      expect((await answers())[1][1]).not.toHaveProperty("tolerance");
      expect((await answers())[0][1]).not.toHaveProperty("marking");
    });

    it("copies both on the first change, and only the newer one can be approved", async () => {
      await expect(store.changeItem(numeric, 0, (item) => approve(item, reviewer, { revision: 1 }, now()))).rejects.toMatchObject({
        message: expect.stringContaining("replaced by version 2"),
      });
      expect(await items.countDocuments({ ref: numeric.ref })).toBe(0);
      await store.changeItem(numeric, 0, (item) => approve(item, reviewer, { revision: 2 }, now()));
      const row = (await items.findOne({ ref: numeric.ref })) as unknown as Item;
      expect(row.revisions.map((r) => [r.revision, r.origin])).toEqual([[1, "code"], [2, "code"]]);
      expect(row.approvals).toMatchObject([{ revision: 2 }]);
      expect((await question(numeric.ref)).map((q) => [q.revision, q.review.status])).toEqual([[1, "unverified"], [2, "approved"]]);
    });
  });

  describe("expiring cached copies", () => {
    it("does nothing for work that doesn't change what students get", async () => {
      await change(0, (item) => saveDraft(item, writer, { body: item.revisions[0].body }, now()));
      await change(1, (item) => edit(item, "Waiting"));
      await change(2, (item) => requestChanges(item, reviewer, { revision: 2, reasons: ["typo"], note: "no" }, now()));
      expect(spy.expire).not.toHaveBeenCalled();
    });

    it("expires the course when an approval gives students something new", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      expect(spy.expire).toHaveBeenCalledTimes(1);
      expect(spy.expire).toHaveBeenCalledWith(`course:${KEY}`);
    });

    it("expires the course on hide, show and restore, and only then", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      await change(1, (item) => edit(item, "Second"));
      await change(2, (item) => approve(item, reviewer, { revision: 2 }, now()));
      spy.expire.mockClear();
      await change(3, (item) => hideItem(item, writer, { reason: "x" }, now()));
      expect(spy.expire).toHaveBeenCalledTimes(1);
      await change(4, (item) => showItem(item, reviewer, { note: "y" }, now()));
      expect(spy.expire).toHaveBeenCalledTimes(2);
      await change(5, (item) => restore(item, reviewer, { revision: 1, note: "z" }, now()));
      expect(spy.expire).toHaveBeenCalledTimes(3);
      expect(spy.expire).toHaveBeenLastCalledWith(`course:${KEY}`);
    });

    it("doesn't expire anything when the change is refused", async () => {
      await change(0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      spy.expire.mockClear();
      await change(0, (item) => hideItem(item, writer, { reason: "x" }, now())).catch(() => {});
      expect(spy.expire).not.toHaveBeenCalled();
    });
  });
});
