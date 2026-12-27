// @vitest-environment node
// Phase 7.5.6b, audit A14: what one read of the course costs as its history
// grows. Before the change, one missing text made the server read every
// revision of every stored item. The numbers printed here are from the local
// test database on one computer: they compare the two ways of reading and say
// nothing about production timings.
//
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 \
//     pnpm exec vitest run src/lib/course/content/__tests__/live.db.test.ts
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../../practice/__tests__/db-helpers";
import { findEntry } from "../../registry";
import { itemId } from "../seeds";
import type { ItemRef } from "../store";
import type { Item, QuestionBody, Revision } from "../types";
import { approve, restore, submit } from "../workflow";
import { at, reviewer, seedCourse, writer } from "./helpers";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({ expireDataTags: () => {}, revalidateDataTags: () => {} }));

const KEY = "cambridge/physics/9702/2025-2027" as const;
const ref: ItemRef = { course: KEY, kind: "question", topicId: "2.1", ref: "p21-swimmer" };
let tick = 0;
const now = () => at(5000 + ++tick);
const { BSON } = mongoose.mongo;
const bytes = (rows: readonly object[]) => rows.reduce((sum, row) => sum + BSON.calculateObjectSize(row), 0);
const isText = (item: Item) => item.kind === "section" || item.kind === "question";
const codeCount = (items: Item[]) => items.reduce((n, item) => n + item.revisions.filter((r) => r.origin === "code").length, 0);

describe.skipIf(!enabled)("what reading the course costs (test database)", () => {
  let store: typeof import("../store");
  let live: typeof import("../live");
  let seeds: typeof import("../seeds");
  let items: mongoose.Collection;
  const entry = findEntry(KEY)!;

  /** A server that has just started: nothing held. */
  const coldStart = async () => {
    vi.resetModules();
    store = await import("../store");
    live = await import("../live");
    seeds = await import("../seeds");
  };
  /** What the last `run` added to the server's counts. */
  const costOf = async <T>(run: () => Promise<T>) => {
    const before = live.readCost();
    const started = performance.now();
    const value = await run();
    const ms = performance.now() - started;
    const after = live.readCost();
    return { value, ms, fetches: after.fetches - before.fetches, items: after.items - before.items, revisions: after.revisions - before.revisions };
  };
  /** The read as it was before the change: every revision of every stored item. */
  const oldRead = async () => {
    const ids = (await items.find({ course: KEY }, { projection: { _id: 1 } }).toArray()).map((row) => row._id);
    const started = performance.now();
    const rows = await items.find({ _id: { $in: ids } } as never, { projection: { revisions: 1 } }).toArray();
    return { ms: performance.now() - started, items: rows.length, revisions: rows.reduce((n, row) => n + (row.revisions as unknown[]).length, 0), bytes: bytes(rows) };
  };
  /**
   * Every item of the course stored, each with `edits` further versions that a
   * reviewer never approved: students can meet none of them.
   */
  const storeWithHistory = async (edits: number, { approved = false } = {}) => {
    const docs = seeds.seedItems(KEY)
      .filter((item) => item.revisions.length)
      .map((item): Item => {
        const first = item.revisions.at(-1)!;
        const extra = Array.from({ length: edits }, (_, i): Revision => ({
          ...first,
          revision: item.revisions.length + i + 1,
          by: { userId: writer.userId, name: writer.name },
          at: at(100 + i),
          origin: "person",
          note: `Edit ${i + 1}`,
        }));
        return {
          ...item,
          version: 1,
          revisions: [...item.revisions, ...extra],
          approvals: approved ? extra.map((r) => ({ revision: r.revision, by: { userId: reviewer.userId, name: reviewer.name }, at: r.at })) : [],
        };
      });
    await items.insertMany(docs as never[]);
    return docs;
  };
  const strip = (course: Awaited<ReturnType<typeof live.liveCourse>>) => JSON.parse(JSON.stringify({ banks: course.banks, lessons: course.lessons }));

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    items = mongoose.connection.collection("courseitems");
  });
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    await items.deleteMany({});
    await coldStart();
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    if (items) await items.deleteMany({});
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });

  it("reads no text at all for a course with nothing stored", async () => {
    const cold = await costOf(() => live.liveCourse(entry));
    expect(cold).toMatchObject({ fetches: 0, items: 0, revisions: 0 });
    expect(strip(cold.value)).toEqual(strip(seedCourse(KEY)));
  });

  it("reads each text students can meet once, and none of the edits they can't", async () => {
    const docs = await storeWithHistory(10);
    const old = await oldRead();
    expect(old.revisions).toBe(codeCount(docs) + docs.length * 10);

    // The pilot serves code text. Plans require approval and pictures have their own route.
    const text = docs.filter(isText);
    const cold = await costOf(() => live.liveCourse(entry));
    expect(cold).toMatchObject({ fetches: 1, items: text.length, revisions: codeCount(text) });
    // The same course as the code alone gives: an unapproved edit changes nothing students get.
    expect(strip(cold.value)).toEqual(strip(seedCourse(KEY)));

    const warm = await costOf(() => live.liveCourse(entry));
    expect(warm).toMatchObject({ fetches: 0, items: 0, revisions: 0 });
    expect(strip(warm.value)).toEqual(strip(cold.value));
  });

  it("reads one text after one approval, where it used to read them all again", async () => {
    await storeWithHistory(10);
    await live.liveCourse(entry);
    const stored = (await store.getItem(ref))!;
    const body = { ...(stored.revisions[0].body as QuestionBody), prompt: "A new wording." };
    const edited = await store.changeItem(ref, stored.version, (item) => submit(item, writer, { body }, now()));

    // Waiting for a reviewer, it is not something students can meet, so it costs nothing.
    expect(await costOf(() => live.liveCourse(entry))).toMatchObject({ fetches: 0, revisions: 0 });

    const revision = edited.revisions.at(-1)!.revision;
    await store.changeItem(ref, edited.version, (item) => approve(item, reviewer, { revision }, now()));
    const after = await costOf(() => live.liveCourse(entry));
    expect(after).toMatchObject({ fetches: 1, items: 1, revisions: 1 });
    const question = after.value.banks.flatMap((b) => b.questions).filter((q) => q.id === ref.ref);
    expect(question.find((q) => q.revision === revision)).toMatchObject({ prompt: "A new wording.", review: { status: "approved" } });
    // Revision 1 is still served for sets that started with it, from what was already held.
    expect(question.find((q) => q.revision === 1)).toBeDefined();
    expect(await costOf(() => live.liveCourse(entry))).toMatchObject({ fetches: 0 });
  });

  it("reads one text after a restore", async () => {
    await storeWithHistory(3);
    const stored = (await store.getItem(ref))!;
    let item = await store.changeItem(ref, stored.version, (i) => approve(i, reviewer, { revision: 1 }, now()));
    const body = { ...(stored.revisions[0].body as QuestionBody), prompt: "Second wording." };
    item = await store.changeItem(ref, item.version, (i) => submit(i, writer, { body }, now()));
    const second = item.revisions.at(-1)!.revision;
    item = await store.changeItem(ref, item.version, (i) => approve(i, reviewer, { revision: second }, now()));
    await live.liveCourse(entry);

    const restored = await store.changeItem(ref, item.version, (i) => restore(i, reviewer, { revision: 1, note: "The first was clearer." }, now()));
    const after = await costOf(() => live.liveCourse(entry));
    expect(after).toMatchObject({ fetches: 1, items: 1, revisions: 1 });
    const current = restored.revisions.at(-1)!.revision;
    const question = after.value.banks.flatMap((b) => b.questions).filter((q) => q.id === ref.ref);
    expect(question.find((q) => q.revision === current)?.prompt).toBe((stored.revisions[0].body as QuestionBody).prompt);
    expect(question.map((q) => q.revision).sort((a, b) => a - b)).toEqual([1, second, current].sort((a, b) => a - b));
  });

  it("reads, on every request, only the revisions a student could meet, with no text", async () => {
    await storeWithHistory(6);
    const stored = (await store.getItem(ref))!;
    const body = { ...(stored.revisions[0].body as QuestionBody), prompt: "Approved later." };
    const edited = await store.changeItem(ref, stored.version, (item) => submit(item, writer, { body }, now()));
    const approvedRevision = edited.revisions.at(-1)!.revision;
    await store.changeItem(ref, edited.version, (item) => approve(item, reviewer, { revision: approvedRevision }, now()));

    const states = await live.readStates(KEY);
    expect(states).toHaveLength(await items.countDocuments({ course: KEY, kind: { $ne: "figure" } }));
    expect(states.some((item) => item.kind === "figure")).toBe(false);
    for (const state of states) {
      expect(Object.keys(state).sort()).toEqual(["_id", "approvals", "hidden", "kind", "ref", "revisions", "topicId"]);
      for (const r of state.revisions) expect(Object.keys(r).sort()).toEqual(["at", "origin", "revision"]);
    }
    const swimmer = states.find((state) => state.ref === ref.ref)!;
    // Ours from the code, and the one approved. The six unapproved edits are not read.
    expect(swimmer.revisions.map((r) => [r.revision, r.origin])).toEqual([[1, "code"], [approvedRevision, "person"]]);
    expect(swimmer.approvals.map((a) => a.revision)).toEqual([approvedRevision]);
    expect(await live.readStates("no/such/course")).toEqual([]);
  });

  it("gives production no first draft, however the read is narrowed", async () => {
    await storeWithHistory(2);
    vi.stubEnv("NODE_ENV", "production");
    const course = await live.liveCourse(entry);
    expect(course.banks.flatMap((b) => b.questions)).toEqual([]);
    expect(course.lessons).toEqual([]);
  });

  it("asks for exactly the revisions named, with their text and nothing about who wrote them", async () => {
    await storeWithHistory(4);
    const id = itemId(KEY, "question", ref.ref, "2.1");
    const other = itemId(KEY, "question", "p21-cyclist", "2.1");
    const rows = await live.readBodies([
      { id, revision: 3 },
      { id: other, revision: 1 },
      { id: other, revision: 2 },
    ]);
    expect(rows.map((row) => [row._id, row.revisions.map((r) => r.revision)]).sort()).toEqual([[id, [3]], [other, [1, 2]]].sort());
    for (const row of rows) for (const r of row.revisions) expect(Object.keys(r).sort()).toEqual(["at", "body", "revision"]);
    expect(await live.readBodies([])).toEqual([]);
    expect(await live.readBodies([{ id: "no-such-item", revision: 1 }])).toEqual([]);
  });

  it("starts again cleanly when it holds too many texts, and still gives the whole course", async () => {
    // 36 approved versions of every item is more than the server keeps (2,000).
    const docs = await storeWithHistory(36, { approved: true });
    const served = docs.reduce((n, item) => {
      if (item.kind === "figure") return n;
      if (item.kind === "plan") return n + 1; // Only the latest approved outline.
      return n + item.revisions.filter((r) => r.origin === "code").length + 36;
    }, 0);
    expect(served).toBeGreaterThan(2000);
    const cold = await costOf(() => live.liveCourse(entry));
    expect(cold.revisions).toBe(served);
    expect(await costOf(() => live.liveCourse(entry))).toMatchObject({ fetches: 0 });

    const stored = (await store.getItem(ref))!;
    const body = { ...(stored.revisions[0].body as QuestionBody), prompt: "One more." };
    const edited = await store.changeItem(ref, stored.version, (item) => submit(item, writer, { body }, now()));
    const revision = edited.revisions.at(-1)!.revision;
    await store.changeItem(ref, edited.version, (item) => approve(item, reviewer, { revision }, now()));
    const after = await costOf(() => live.liveCourse(entry));
    // Over the limit, so the store starts again from what this request holds. Only the new text is read:
    // before the Phase 7.5 audit corrections everything was read again, and a second request at that
    // moment could be built with text missing (see body-cache.test.ts).
    expect(after).toMatchObject({ fetches: 1, revisions: 1 });
    expect(live.readCost().kept).toBe(served + 1);
    const questions = after.value.banks.flatMap((b) => b.questions);
    expect(questions.every((q) => typeof q.prompt === "string" && q.prompt.length > 0)).toBe(true);
    expect(questions.filter((q) => q.id === ref.ref)).toHaveLength(stored.revisions.filter((r) => r.origin === "code").length + 36 + 1);
  });

  it("measures the old read against the new, as the history grows", async () => {
    const table: Record<string, unknown>[] = [];
    for (const edits of [0, 5, 20, 80]) {
      await items.deleteMany({});
      await coldStart();
      const docs = await storeWithHistory(edits);
      const old = await oldRead();
      const wanted = docs.filter(isText).flatMap((item) => item.revisions.filter((r) => r.origin === "code").map((r) => ({ id: item._id, revision: r.revision })));
      const started = performance.now();
      const rows = await live.readBodies(wanted);
      const newMs = performance.now() - started;
      const cold = await costOf(() => live.liveCourse(entry));
      const warm = await costOf(() => live.liveCourse(entry));
      // What every request reads, held or not: which revisions exist and who approved them, without any text.
      const oldState = await items
        .find({ course: KEY }, { projection: { topicId: 1, kind: 1, ref: 1, approvals: 1, hidden: 1, "revisions.revision": 1, "revisions.at": 1, "revisions.origin": 1 } })
        .toArray();
      const state = await live.readStates(KEY);
      expect(state.reduce((n, item) => n + item.revisions.length, 0)).toBe(codeCount(docs.filter((item) => item.kind !== "figure")));

      const stored = (await store.getItem(ref))!;
      const body = { ...(stored.revisions[0].body as QuestionBody), prompt: `Edit after ${edits}.` };
      const edited = await store.changeItem(ref, stored.version, (item) => submit(item, writer, { body }, now()));
      await store.changeItem(ref, edited.version, (item) => approve(item, reviewer, { revision: edited.revisions.at(-1)!.revision }, now()));
      const oldAfterEdit = await oldRead();
      const afterEdit = await costOf(() => live.liveCourse(entry));
      const one = await live.readBodies([{ id: stored._id, revision: edited.revisions.at(-1)!.revision }]);

      table.push({
        "unapproved edits per item": edits,
        "old: revisions": old.revisions,
        "old: kB": Math.round(old.bytes / 1024),
        "old: ms": Math.round(old.ms),
        "new cold: revisions": cold.revisions,
        "new cold: kB": Math.round(bytes(rows) / 1024),
        "new cold: ms": Math.round(newMs),
        "new warm: revisions": warm.revisions,
        "new warm: ms": Math.round(warm.ms),
        "every request, old: kB": Math.round(bytes(oldState) / 1024),
        "every request, new: kB": Math.round(bytes(state) / 1024),
        "after one edit, old: revisions": oldAfterEdit.revisions,
        "after one edit, old: kB": Math.round(oldAfterEdit.bytes / 1024),
        "after one edit, new: revisions": afterEdit.revisions,
        "after one edit, new: kB": Math.round((bytes(one) / 1024) * 10) / 10,
      });
      // The new read does not grow with edits students can't meet. The old one did.
      expect(cold.revisions).toBe(wanted.length);
      expect(old.revisions).toBe(codeCount(docs) + docs.length * edits);
      expect(warm.revisions).toBe(0);
      expect(afterEdit.revisions).toBe(1);
      expect(oldAfterEdit.revisions).toBe(old.revisions + 1);
      if (edits >= 5) expect(bytes(rows)).toBeLessThan(old.bytes / 2);
    }
    console.info("A14 MEASURED " + JSON.stringify(table));
    const sizes = table.map((row) => row["new cold: kB"] as number);
    // Within a kilobyte of each other at every length of history.
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  }, 120_000);
});
