// @vitest-environment node
// Phase 7.5.6b, audit A15: whether search, the course page, a chapter and a
// lesson's own address agree after something is published, withdrawn or
// restored. The site's page memory is stood in for by one that keeps each
// read for its stated lifetime and forgets it when one of its tags is
// dropped, which is what Next's does. Time is moved by hand.
//
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 \
//     pnpm exec vitest run src/lib/course/__tests__/surfaces.db.test.ts
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { COURSE_REVALIDATE, LEGACY_TAG, REVIEWED_REVALIDATE, courseTag } from "../cache";
import type { ItemRef } from "../content/store";
import { approve, hideItem, restore, showItem, submit } from "../content/workflow";
import { reviewer, writer } from "../content/__tests__/helpers";
import type { QuestionBody } from "../content/types";
import { assertTestDatabase } from "../practice/__tests__/db-helpers";
import { LEGACY_2_1_MARKDOWN, legacyRows } from "./fixtures";

const enabled = process.env.RUN_DB_TESTS === "1";

type Kept = { value: string; tags: string[]; revalidate: number; until: number };
const memory = vi.hoisted(() => ({ kept: new Map<string, Kept>(), now: 0, dropped: [] as string[][] }));
const who = vi.hoisted(() => ({ roles: null as string[] | null }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => {
  const drop = (...tags: string[]) => {
    memory.dropped.push(tags);
    for (const [id, entry] of memory.kept) if (entry.tags.some((tag) => tags.includes(tag))) memory.kept.delete(id);
  };
  return {
    cachedQuery: async (key: string[], run: () => Promise<unknown>, { revalidate, tags }: { revalidate: number; tags: string[] }) => {
      const id = JSON.stringify(key);
      const hit = memory.kept.get(id);
      if (hit && hit.until > memory.now) return JSON.parse(hit.value);
      const value = (await run()) ?? null;
      memory.kept.set(id, { value: JSON.stringify(value), tags, revalidate, until: memory.now + revalidate * 1000 });
      return JSON.parse(JSON.stringify(value));
    },
    expireDataTags: drop,
    revalidateDataTags: drop,
  };
});
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/getAuthSession", () => ({
  getAuthSession: async () =>
    who.roles && { userId: "c", user: { email: "a@example.com", name: who.roles[0] }, userData: { id: who.roles[0], roles: who.roles, isOwner: false } },
}));

const KEY = "cambridge/physics/9702/2025-2027" as const;
const CODES = ["9702", "9999"];
const ROUTE = { board: "cambridge", level: "as-level", subject: "physics", subjectCode: "9702" };
const DYNAMICS = legacyRows.find((r) => r.topicId === "3.1")!;
const DYNAMICS_PATH = `/learn/cambridge/as-level/physics/9702/${DYNAMICS.chapterSlug}/${DYNAMICS.slug}`;
const HOUR = 3600 * 1000;
const section: ItemRef = { course: KEY, kind: "section", topicId: "2.1", ref: "motion-graphs" };
const question: ItemRef = { course: KEY, kind: "question", topicId: "2.1", ref: "p21-swimmer" };
let tick = 0;
const now = () => new Date(Date.parse("2026-12-22T10:00:00Z") + ++tick * 60_000);

describe.skipIf(!enabled)("the four places a lesson shows (test database)", () => {
  let catalogue: typeof import("../catalogue");
  let server: typeof import("../server");
  let curriculum: typeof import("@/lib/data/curriculum");
  let store: typeof import("../content/store");
  let live: typeof import("../content/live");
  let bank: typeof import("../practice/bank");
  let refresh: (req: Request) => Promise<Response>;
  let db: mongoose.mongo.Db;

  const topicDoc = (row: (typeof legacyRows)[number]) => ({
    ...row,
    chapter: row.topicId.split(".")[0],
    chapterTitle: row.chapterSlug,
    introMarkdown: "",
    detailedNotesMarkdown: row.topicId === "2.1" ? LEGACY_2_1_MARKDOWN : `## ${row.title}`,
    quickRevisionMarkdown: "",
    published: true,
  });
  const entry = async () => (await import("../registry")).findEntry(KEY)!;
  const view = async () => {
    const read = await catalogue.readCourse(ROUTE);
    if (read?.kind !== "course") throw new Error(`expected a course, got ${read?.kind ?? "null"}`);
    return read.view;
  };
  const anchors = (links: { href: string }[]) => links.map((link) => link.href.split("#")[1]);

  /** Whether each place offers the older lesson 3.1. */
  const older = async () => {
    const links = await catalogue.getCourseLinks();
    const chapters = (await view()).stages.flatMap((stage) => stage.chapters);
    const chapter = chapters.find((c) => c.topics.some((t) => t.id === "3.1"))!;
    const page = await curriculum.getTopicPageData("cambridge", "as-level", "physics", "9702", DYNAMICS.chapterSlug, DYNAMICS.slug);
    return {
      search: links.topics.some((t) => t.href === DYNAMICS_PATH),
      course: chapters.flatMap((c) => c.topics).find((t) => t.id === "3.1")?.href === DYNAMICS_PATH,
      chapter: chapter.topics.find((t) => t.id === "3.1")?.href === DYNAMICS_PATH,
      address: !!page.topicDoc,
    };
  };
  const everywhere = { search: true, course: true, chapter: true, address: true };
  const nowhere = { search: false, course: false, chapter: false, address: false };

  /** What each place shows of the reviewed lesson 2.1 and its questions. */
  const reviewed = async () => {
    const links = await catalogue.getCourseLinks();
    const course = await live.liveCourse(await entry());
    const topic = (await view()).stages.flatMap((s) => s.chapters.flatMap((c) => c.topics)).find((t) => t.id === "2.1")!;
    return {
      search: anchors(links.sections.filter((s) => s.kind === "section")),
      course: anchors(topic.sections),
      // The chapter page and the lesson's own address both read the lesson itself.
      lesson: course.lessons.find((l) => l.topicId === "2.1")?.sections.map((s) => s.id) ?? [],
      practiceInSearch: links.sections.some((s) => s.kind === "practice"),
      questions: bank.summaries(course, ["2.1"]).length,
      approvedQuestions: (await server.getLinkedAssets(KEY, "2.1"))?.verifiedQuestions,
    };
  };
  const press = async (roles: string[] | null, { course = KEY as string, origin = "http://localhost", extra = {} } = {}) => {
    who.roles = roles;
    const res = await refresh(
      new Request("http://localhost/api/admin/courses/refresh", {
        method: "POST",
        headers: { "content-type": "application/json", origin, host: "localhost" },
        body: JSON.stringify({ course, ...extra }),
      }),
    );
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const clear = () =>
    Promise.all([
      db.collection("topics").deleteMany({ code: { $in: CODES } }),
      db.collection("subjectguides").deleteMany({ examCode: { $in: CODES } }),
      db.collection("courseitems").deleteMany({}),
    ]);

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    db = mongoose.connection.db!;
    catalogue = await import("../catalogue");
    server = await import("../server");
    curriculum = await import("@/lib/data/curriculum");
    store = await import("../content/store");
    live = await import("../content/live");
    bank = await import("../practice/bank");
    refresh = (await import("@/app/api/admin/courses/refresh/route")).POST;
  }, 30_000);
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    memory.kept.clear();
    memory.dropped.length = 0;
    memory.now = 0;
    await clear();
    await db.collection("topics").insertMany([...legacyRows].reverse().map(topicDoc));
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    if (!db) return;
    await clear();
    await mongoose.disconnect();
  });

  describe("a reviewed lesson section or question", () => {
    it("is gone from every place at once when it is withdrawn, and back at once when it is shown again", async () => {
      const before = await reviewed();
      expect(before.search).toEqual(before.course);
      expect(before.lesson).toEqual(before.course);
      expect(before.course).toContain("motion-graphs");

      const hidden = await store.changeItem(section, 0, (item) => hideItem(item, writer, { reason: "A graph is wrong." }, now()));
      const after = await reviewed();
      // Nothing was waited for and nothing was pressed.
      expect(after.search).toEqual(after.course);
      expect(after.lesson).toEqual(after.course);
      expect(after.course).not.toContain("motion-graphs");
      expect(after.course).toHaveLength(before.course.length - 1);

      await store.changeItem(section, hidden.version, (item) => showItem(item, reviewer, { note: "The graph was right." }, now()));
      expect(await reviewed()).toEqual(before);
    });

    it("counts an approved question everywhere at once, and stops counting it when it is withdrawn", async () => {
      const before = await reviewed();
      expect(before.approvedQuestions).toBe(0);
      const approved = await store.changeItem(question, 0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      expect((await reviewed()).approvedQuestions).toBe(1);

      const hidden = await store.changeItem(question, approved.version, (item) => hideItem(item, writer, { reason: "Two answers are right." }, now()));
      const after = await reviewed();
      expect(after.approvedQuestions).toBe(0);
      expect(after.questions).toBe(before.questions - 1);
      expect(after.practiceInSearch).toBe(true);

      await store.changeItem(question, hidden.version, (item) => showItem(item, reviewer, { note: "Only one is." }, now()));
      expect(await reviewed()).toMatchObject({ approvedQuestions: 1, questions: before.questions });
    });

    it("gives students a restored version at once", async () => {
      const first = (await store.getItem(question))!;
      const original = (first.revisions[0].body as QuestionBody).prompt;
      let item = await store.changeItem(question, 0, (i) => approve(i, reviewer, { revision: 1 }, now()));
      item = await store.changeItem(question, item.version, (i) => submit(i, writer, { body: { ...(first.revisions[0].body as QuestionBody), prompt: "A second wording." } }, now()));
      const second = item.revisions.at(-1)!.revision;
      item = await store.changeItem(question, item.version, (i) => approve(i, reviewer, { revision: second }, now()));
      const current = async () => bank.summaries(await live.liveCourse(await entry()), ["2.1"]).find((q) => q.id === question.ref);
      expect(await current()).toMatchObject({ revision: second });
      await reviewed();

      await store.changeItem(question, item.version, (i) => restore(i, reviewer, { revision: 1, note: "The first was clearer." }, now()));
      const restored = await current();
      expect(restored!.revision).toBeGreaterThan(second);
      const served = (await live.liveCourse(await entry())).banks.flatMap((b) => b.questions).find((q) => q.id === question.ref && q.revision === restored!.revision);
      expect(served?.prompt).toBe(original);
      expect((await reviewed()).approvedQuestions).toBe(1);
    });

    it("changed by another process, is remembered for five minutes, but never marked", async () => {
      const approved = await store.changeItem(question, 0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      const before = await reviewed();
      const answer = { id: question.ref, revision: 1, answer: { choice: "a" }, submission: "s", seen: [], current: [] };
      const marked = async () => bank.check((await bank.markingCourse(KEY))!, answer);
      expect(await marked()).not.toBeNull();
      memory.dropped.length = 0;

      // As a script or a second server would: this site is told nothing.
      const { _id, version, ...hidden } = hideItem(approved, writer, { reason: "Two answers are right." }, now());
      await db.collection("courseitems").updateOne({ _id } as never, { $set: { ...hidden, version } });
      expect(memory.dropped).toEqual([]);
      expect(await reviewed()).toEqual(before);
      // Not marked wrong, or at all: the student is told it was withdrawn.
      expect(await marked()).toBeNull();

      memory.now += REVIEWED_REVALIDATE * 1000 + 1;
      expect((await reviewed()).questions).toBe(before.questions - 1);
    });

    it("comes back from memory exactly as it was read, dates and all", async () => {
      await store.changeItem(question, 0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      const one = await entry();
      await live.liveCourse(one);
      const kept = JSON.parse(JSON.stringify(await live.liveCourse(one)));
      expect(kept).toEqual(JSON.parse(JSON.stringify(await live.freshCourse(one))));
    });

    it("reads again when what it remembers names text the database no longer has", async () => {
      await store.changeItem(question, 0, (item) => approve(item, reviewer, { revision: 1 }, now()));
      const one = await entry();
      await live.liveCourse(one);
      const states = [...memory.kept.entries()].find(([id]) => id.includes('"states"'))![1];
      const rows = JSON.parse(states.value);
      rows[0].revisions[0].at = new Date(0).toISOString();
      states.value = JSON.stringify(rows);
      expect(await live.liveCourse(one)).toEqual(await live.freshCourse(one));
    });

    it("drops only its own course's pages, and says so once for each change students can see", async () => {
      await reviewed();
      memory.dropped.length = 0;
      const hidden = await store.changeItem(section, 0, (item) => hideItem(item, writer, { reason: "x" }, now()));
      await store.changeItem(section, hidden.version, (item) => showItem(item, reviewer, { note: "y" }, now()));
      expect(memory.dropped).toEqual([[courseTag(KEY)], [courseTag(KEY)]]);
    });
  });

  describe("an older topic record, changed by a script outside the site", () => {
    const unpublish = () => db.collection("topics").updateOne({ code: "9702", topicId: "3.1" }, { $set: { published: false } });
    const publish = () => db.collection("topics").updateOne({ code: "9702", topicId: "3.1" }, { $set: { published: true } });

    it("is remembered everywhere after it is unpublished, because nothing told the site", async () => {
      expect(await older()).toEqual(everywhere);
      await unpublish();
      expect(await older()).toEqual(everywhere);
      expect(memory.dropped).toEqual([]);
    });

    it("is gone from every place at once when staff refresh the student pages", async () => {
      expect(await older()).toEqual(everywhere);
      await unpublish();
      expect(await press(["admin"])).toEqual({ status: 200, body: { refreshed: [LEGACY_TAG, courseTag(KEY)] } });
      expect(await older()).toEqual(nowhere);
      // The 31 other lessons are untouched.
      expect((await view()).lessons).toBe(31);
    });

    it("shows in every place at once when it is published and staff refresh", async () => {
      await unpublish();
      expect(await older()).toEqual(nowhere);
      await publish();
      expect(await older()).toEqual(nowhere);
      expect((await press(["admin"])).status).toBe(200);
      expect(await older()).toEqual(everywhere);
    });

    it("left alone, leaves search and the course together within the hour, and the lesson's own address for a day", async () => {
      expect(await older()).toEqual(everywhere);
      await unpublish();
      memory.now += HOUR - 1000;
      expect(await older()).toEqual(everywhere);
      memory.now += 2000;
      // Search and the course page used to be an hour and a day. The address is the older site's own
      // reader, which every live lesson page uses, and is left as it was: see the tracker, decision 17.
      expect(await older()).toEqual({ search: false, course: false, chapter: false, address: true });
      memory.now += 24 * HOUR;
      expect(await older()).toEqual(nowhere);
    });

    it("keeps every course read for the one lifetime, under the tag a refresh drops", async () => {
      await older();
      await reviewed();
      const course = [...memory.kept].filter(([id]) => (JSON.parse(id) as string[])[0] === "course");
      expect(course.length).toBeGreaterThanOrEqual(4);
      for (const [id, entry] of course) {
        // What is approved or hidden is remembered for minutes. The older records are for an hour.
        expect(entry.revalidate, id).toBe(id.includes('"states"') ? REVIEWED_REVALIDATE : COURSE_REVALIDATE);
        expect(entry.tags, id).toContain(LEGACY_TAG);
      }
      // Whatever depends on reviewed records is also under the course's own tag.
      for (const [id, entry] of course.filter(([id]) => /"(states|tree|lesson|assets|availability)"/.test(id))) expect(entry.tags, id).toContain(courseTag(KEY));
      // And the older site's readers are under the same tag, so one refresh reaches them.
      for (const [id, entry] of [...memory.kept].filter(([id]) => (JSON.parse(id) as string[])[0] === "curriculum")) expect(entry.tags, id).toContain(LEGACY_TAG);
    });
  });

  describe("the refresh itself", () => {
    it("is not there while the pilot is off", async () => {
      vi.stubEnv("PHYSICS_9702_PILOT", "");
      expect((await press(["owner"])).status).toBe(404);
      expect(memory.dropped).toEqual([]);
    });

    it("refuses visitors, students, other sites, other courses and anything extra", async () => {
      expect((await press(null)).status).toBe(403);
      expect((await press(["user"])).status).toBe(403);
      expect((await press(["admin"], { origin: "https://evil.example" })).status).toBe(403);
      expect((await press(["admin"], { course: "cambridge/history/9489/2024-2026" })).status).toBe(404);
      expect((await press(["admin"], { extra: { tags: ["blogs"] } })).status).toBe(400);
      expect(memory.dropped).toEqual([]);
    });

    it("changes no record", async () => {
      const count = async () => [await db.collection("topics").countDocuments({ code: "9702" }), await db.collection("courseitems").countDocuments({})];
      const before = await count();
      expect((await press(["admin"])).status).toBe(200);
      expect(await count()).toEqual(before);
    });
  });
});
