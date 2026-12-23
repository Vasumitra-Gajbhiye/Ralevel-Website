// Study sync against the local test Mongo (docker, port 27028). Opt-in:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/study/__tests__/sync
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { COURSE, assertTestDatabase, newStudent, post, read, rightAnswer, uuid, wrongAnswer } from "../../course/practice/__tests__/db-helpers";
import type { PracticeSession } from "@/lib/course/practice/session";
import type { Snapshot, SyncOp } from "../sync-types";

const enabled = process.env.RUN_DB_TESTS === "1";

const env = vi.hoisted(() => ({
  session: { current: null as null | { userId: string; userData: { id: string } } },
  limit: null as null | Response,
  limited: [] as unknown[][],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({
  enforceRateLimit: async (...args: unknown[]) => {
    env.limited.push(args);
    return env.limit;
  },
}));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => env.session.current }));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: async (_key: unknown, load: () => unknown) => load() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const NOW = Date.parse("2026-12-21T12:00:00Z");
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const COURSE_ID = "cambridge/physics/9702";

describe.skipIf(!enabled)("study sync (test database)", () => {
  let route: typeof import("@/app/api/study/sync/route").POST;
  let Attempt: typeof import("@/models/practiceAttempt").default;
  let FollowUp: typeof import("@/models/practiceFollowUp").default;
  let PracticeSet: typeof import("@/models/practiceSet").default;
  let Lessons: typeof import("@/models/lessonState").default;
  let Activity: typeof import("@/models/studyActivity").default;
  let Settings: typeof import("@/models/studySettings").default;
  let lessonPath: string;

  let students: string[] = [];
  let student: string;
  const clerk = (id: string) => `clerk_${id}`;
  const signIn = (id = student) => {
    env.session.current = { userId: clerk(id), userData: { id } };
  };
  const newSignedIn = () => {
    const id = newStudent();
    students.push(id);
    signIn(id);
    return id;
  };

  const sync = async (ops: unknown[] = [], extra: Record<string, unknown> = {}, as = student) =>
    read(await route(post("/api/study/sync", { account: clerk(as), ops, pull: true, ...extra })));
  const snapshot = async (as = student) => (await sync([], {}, as)).body.snapshot as Snapshot;

  /* ----------------------------------- Builders ----------------------------------- */

  const attempt = (id: string, right: boolean, at: number, extra: Record<string, unknown> = {}): SyncOp =>
    ({ type: "attempt", course: COURSE, submission: uuid(), set: "set-1", id, revision: 1, answer: right ? rightAnswer(id) : wrongAnswer(id), hint: false, at, ...extra }) as SyncOp;
  const read_ = (topicId: string, on: boolean, at: number, course = COURSE_ID): SyncOp => ({ type: "read", course, topicId, read: on, at });
  const reading = (at: number, over: Record<string, unknown> = {}) => ({ path: lessonPath, title: "2.1 Equations of motion", topicId: "2.1", at, ...over });
  const place = (at: number, over: Record<string, unknown> = {}, course = COURSE_ID): SyncOp => ({ type: "place", course, reading: reading(at, over) as never, at });
  const clearPlace = (at: number): SyncOp => ({ type: "place", course: COURSE_ID, reading: null, at });
  const section = (over: Record<string, unknown> = {}) => ({ course: COURSE, topicId: "2.1", section: "motion-graphs", revision: 1, title: "Motion graphs", lesson: "2.1 Equations of motion", at: 1000, ...over });
  const save = (at: number, on = true, over: Record<string, unknown> = {}): SyncOp => ({ type: "save", item: section({ at, ...over }) as never, saved: on, at });
  const setOp = (over: Record<string, unknown> = {}, ids = ["p21-ball-slope", "p21-swimmer", "p21-cyclist"]): SyncOp => ({
    type: "set",
    set: {
      id: uuid(),
      course: COURSE,
      topics: ["2.1"],
      items: ids.map((id) => ({ ref: { id, revision: 1 }, section: "motion-graphs", skill: "signed-area", seen: "new" as const })),
      index: 0,
      startedAt: NOW - HOUR,
      updatedAt: NOW - HOUR,
      ...over,
    } as never,
  });
  const setOf = (op: SyncOp) => (op as Extract<SyncOp, { type: "set" }>).set;

  /* ------------------------------------ Reading ------------------------------------ */

  const lessons = () => Lessons.find({ userId: student }).lean<Record<string, any>[]>();
  const counts = async (userId = student) => ({
    attempts: await Attempt.countDocuments({ userId }),
    followUps: await FollowUp.countDocuments({ userId }),
    sets: await PracticeSet.countDocuments({ userId }),
    lessons: await Lessons.countDocuments({ userId }),
    activity: await Activity.countDocuments({ userId }),
  });
  const everything = async (userId = student) => ({
    attempts: await Attempt.find({ userId }).sort({ submission: 1 }).lean(),
    followUps: await FollowUp.find({ userId }).lean(),
    sets: await PracticeSet.find({ userId }).sort({ id: 1 }).lean(),
    lessons: await Lessons.find({ userId }).lean(),
    activity: await Activity.find({ userId }).sort({ day: 1 }).lean(),
  });
  const EMPTY = { attempts: 0, followUps: 0, sets: 0, lessons: 0, activity: 0 };

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    route = (await import("@/app/api/study/sync/route")).POST;
    Attempt = (await import("@/models/practiceAttempt")).default;
    FollowUp = (await import("@/models/practiceFollowUp")).default;
    PracticeSet = (await import("@/models/practiceSet")).default;
    Lessons = (await import("@/models/lessonState")).default;
    Activity = (await import("@/models/studyActivity")).default;
    Settings = (await import("@/models/studySettings")).default;
    await Promise.all([Attempt.init(), FollowUp.init(), PracticeSet.init(), Lessons.init(), Activity.init(), Settings.init()]);
    const { findEntry } = await import("@/lib/course/registry");
    const { lessonUrl } = await import("@/lib/course/urls");
    lessonPath = lessonUrl(findEntry(COURSE)!, "2.1")!;
  });

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    env.limit = null;
    env.limited = [];
    students = [];
    student = newSignedIn();
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    const ids = students.map((id) => new mongoose.Types.ObjectId(id));
    await Promise.all([Attempt, FollowUp, PracticeSet, Lessons, Activity, Settings].map((model) => model.deleteMany({ userId: { $in: ids } })));
  });
  afterAll(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });

  /* ------------------------------------- The route ------------------------------------- */

  describe("who may sync", () => {
    it("is a 404 while the pilot is off, whoever asks and whatever they send", async () => {
      vi.stubEnv("PHYSICS_9702_PILOT", "");
      expect((await sync([read_("2.1", true, NOW - HOUR)])).status).toBe(404);
      env.session.current = null;
      expect((await sync()).status).toBe(404);
      expect((await read(await route(post("/api/study/sync", null, { raw: "{" })))).status).toBe(404);
      expect(await counts()).toEqual(EMPTY);
    });

    it("is a 404 once the live site is switched off, and on a deployment", async () => {
      vi.stubEnv("NODE_ENV", "production").stubEnv("PHYSICS_9702_PILOT", "off");
      expect((await sync([read_("2.1", true, NOW - HOUR)])).status).toBe(404);
      vi.stubEnv("NODE_ENV", "development").stubEnv("PHYSICS_9702_PILOT", "local");
      vi.stubEnv("VERCEL", "1");
      expect((await sync()).status).toBe(404);
      expect(await counts()).toEqual(EMPTY);
    });

    it("is a 401 when signed out, and writes nothing", async () => {
      env.session.current = null;
      const res = await sync([read_("2.1", true, NOW - HOUR)]);
      expect(res.status).toBe(401);
      expect(await counts()).toEqual(EMPTY);
    });

    it("is a 409 when the page was opened by someone else, and writes nothing for either", async () => {
      const other = newSignedIn();
      const res = await sync([read_("2.1", true, NOW - HOUR), attempt("p21-ball-slope", true, NOW - HOUR)], {}, student);
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: "Signed in as someone else" });
      expect(await counts(student)).toEqual(EMPTY);
      expect(await counts(other)).toEqual(EMPTY);
      expect(JSON.stringify(res.body)).not.toContain(student);
    });

    it("is a 403 for another origin or none, before anything is read", async () => {
      for (const origin of ["https://evil.example", "http://localhost:3001", "null", null]) {
        const req = post("/api/study/sync", { account: clerk(student), ops: [read_("2.1", true, NOW - HOUR)], pull: true }, { origin });
        expect((await read(await route(req))).status, String(origin)).toBe(403);
      }
      expect(await counts()).toEqual(EMPTY);
    });

    it("asks the rate limit about this student, and returns its answer unchanged", async () => {
      expect((await sync()).status).toBe(200);
      expect(env.limited.at(-1)).toEqual([expect.anything(), "study-sync", { limit: 120, windowSec: 60 }, clerk(student)]);
      env.limit = Response.json({ error: "Too many requests" }, { status: 429 });
      const res = await sync([read_("2.1", true, NOW - HOUR)]);
      expect(res.status).toBe(429);
      expect(await counts()).toEqual(EMPTY);
    });
  });

  describe("what may be sent", () => {
    const bad: [string, unknown][] = [
      ["a body that isn't JSON", "{not json"],
      ["no body", null],
      ["no account", { ops: [], pull: true }],
      ["an empty account", { account: "", ops: [], pull: true }],
      ["no pull flag", { account: "x", ops: [] }],
      ["no ops", { account: "x", pull: true }],
      ["an unknown key", { account: "x", ops: [], pull: true, extra: 1 }],
      ["an unknown operation", { account: "x", ops: [{ type: "delete", all: true }], pull: true }],
      ["a bad time zone length", { account: "x", ops: [], pull: true, timeZone: "x".repeat(65) }],
    ];
    it.each(bad)("is a 400 for %s", async (_, payload) => {
      const res =
        typeof payload === "string"
          ? read(await route(post("/api/study/sync", null, { raw: payload })))
          : read(await route(post("/api/study/sync", payload)));
      expect((await res).status).toBe(400);
      expect(await counts()).toEqual(EMPTY);
    });

    it("is a 400 for sixty-one changes, and all sixty are accepted", async () => {
      const many = (n: number) => Array.from({ length: n }, (_, i) => read_(`2.${i + 1}`, true, NOW - HOUR));
      expect((await sync(many(61))).status).toBe(400);
      expect(await counts()).toEqual(EMPTY);
      expect((await sync(many(60))).status).toBe(200);
    });

    it.each<[string, () => unknown]>([
      ["an answer that says it was right", () => ({ ...attempt("p21-ball-slope", true, NOW - HOUR), correct: true })],
      ["an answer with a submission that isn't a UUID", () => ({ ...attempt("p21-ball-slope", true, NOW - HOUR), submission: "abc" })],
      ["an answer with a negative time", () => attempt("p21-ball-slope", true, -1)],
      ["an answer at a time that isn't a number", () => attempt("p21-ball-slope", true, "now" as never)],
      ["an answer with an unknown key in it", () => attempt("p21-ball-slope", true, NOW - HOUR, { answer: { text: "15", unit: "m", extra: 1 } })],
      ["an answer with too long a text", () => attempt("p21-ball-slope", true, NOW - HOUR, { answer: { text: "1".repeat(81) } })],
      ["a read mark for a topic that isn't a number", () => read_("abc", true, NOW - HOUR)],
      ["a read mark with a path for a topic", () => read_("../2.1", true, NOW - HOUR)],
      ["a place that isn't a lesson path", () => place(NOW - HOUR, { path: "https://evil.example/learn" })],
      ["a saved section with a bad ID", () => save(NOW - HOUR, true, { section: "Not A Section" })],
      ["a set with no questions", () => setOp({ items: [] })],
      ["a set with an index past its questions", () => setOp({ index: 9 })],
      ["a set that carries answers", () => setOp({ items: [{ ref: { id: "p21-swimmer", revision: 1 }, section: "motion-graphs", skill: "signed-area", seen: "new", attempt: { correct: true } }] })],
      ["a set that carries a draft", () => setOp({ items: [{ ref: { id: "p21-swimmer", revision: 1 }, section: "motion-graphs", skill: "signed-area", seen: "new", draft: { choice: "a" } }] })],
      ["a set with an ID that isn't a UUID", () => setOp({ id: "mine" })],
    ])("is a 400 for %s, and none of the changes sent with it are kept", async (_, make) => {
      const res = await sync([read_("2.1", true, NOW - HOUR), make()]);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Invalid changes" });
      expect(await counts()).toEqual(EMPTY);
    });

    it("says nothing about the account in an error", async () => {
      const res = await sync([{ type: "nope" }]);
      expect(JSON.stringify(res.body)).not.toMatch(/userId|ObjectId|clerk/);
    });
  });

  describe("the answer", () => {
    it("is the account's copy when asked for, and just says so when not", async () => {
      const full = await sync([], { pull: true });
      expect(full.status).toBe(200);
      expect(full.headers.get("cache-control")).toBe("no-store");
      expect(full.body).toEqual({ snapshot: { sets: [], checks: {}, seen: {}, marks: {}, pages: {}, readings: {}, saved: [] } });
      const quiet = await sync([read_("2.1", true, NOW - HOUR)], { pull: false });
      expect(quiet.body).toEqual({ ok: true });
      expect((await snapshot()).marks).toEqual({ [COURSE_ID]: { "2.1": NOW - HOUR } });
    });

    it("is a plain 500, with nothing about the cause, when the database fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(Lessons, "updateOne").mockRejectedValueOnce(new Error("secret host name down") as never);
      const res = await sync([read_("2.1", true, NOW - HOUR)]);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: "Something went wrong" });
    });
  });

  /* ------------------------------ Reading, places, bookmarks ------------------------------ */

  describe("lesson reading", () => {
    it("saves read marks, places and bookmarks, and gives them back", async () => {
      await sync([read_("2.1", true, NOW - 3 * HOUR), place(NOW - 2 * HOUR, { section: "Free fall" }), save(NOW - HOUR)]);
      const snap = await snapshot();
      expect(snap.marks).toEqual({ [COURSE_ID]: { "2.1": NOW - 3 * HOUR } });
      expect(snap.readings[COURSE_ID]).toEqual({ path: lessonPath, title: "2.1 Equations of motion", topicId: "2.1", section: "Free fall", at: NOW - 2 * HOUR });
      expect(snap.saved).toEqual([{ course: COURSE, topicId: "2.1", section: "motion-graphs", revision: 1, title: "Motion graphs", lesson: "2.1 Equations of motion", at: NOW - HOUR }]);
      // Reading never counts as study.
      expect(await counts()).toMatchObject({ attempts: 0, activity: 0 });
    });

    it("keeps each page's tick on the lesson's one row, latest wins, and only pages the lesson has", async () => {
      const page = (id: string, done: boolean, at: number): SyncOp => ({ type: "page", course: COURSE_ID, topicId: "2.1", page: id, done, at });
      await sync([page("area-and-direction", true, NOW - 3 * HOUR), page("curves-and-tangents", true, NOW - 3 * HOUR), page("not-a-page", true, NOW - 3 * HOUR)]);
      expect((await snapshot()).pages).toEqual({ [COURSE_ID]: { "2.1": { "area-and-direction": NOW - 3 * HOUR, "curves-and-tangents": NOW - 3 * HOUR } } });
      await sync([page("curves-and-tangents", false, NOW - HOUR)]);
      await sync([page("curves-and-tangents", true, NOW - 2 * HOUR)]);
      expect((await snapshot()).pages).toEqual({ [COURSE_ID]: { "2.1": { "area-and-direction": NOW - 3 * HOUR } } });
      expect(await lessons()).toHaveLength(1);
    });

    it("takes one row for a lesson, whichever of the three parts arrives first", async () => {
      await sync([save(NOW - HOUR)]);
      await sync([place(NOW - 2 * HOUR)]);
      await sync([read_("2.1", true, NOW - 3 * HOUR)]);
      expect(await lessons()).toHaveLength(1);
    });

    it("lets the latest read or unread win, whatever order they arrive in", async () => {
      await sync([read_("2.1", true, NOW - 2 * HOUR)]);
      await sync([read_("2.1", false, NOW - 3 * HOUR)]);
      expect((await snapshot()).marks).toEqual({ [COURSE_ID]: { "2.1": NOW - 2 * HOUR } });
      await sync([read_("2.1", false, NOW - HOUR)]);
      expect((await snapshot()).marks).toEqual({});
      await sync([read_("2.1", true, NOW - 90 * 60 * 1000)]);
      expect((await snapshot()).marks).toEqual({});
    });

    it("lets an unread that arrives first stand against an older read that arrives after", async () => {
      await sync([read_("2.1", false, NOW - HOUR)]);
      await sync([read_("2.1", true, NOW - 2 * HOUR)]);
      expect((await snapshot()).marks).toEqual({});
    });

    it("lets the latest place win, whatever order they arrive in", async () => {
      await sync([place(NOW - HOUR, { section: "New" })]);
      await sync([place(NOW - 3 * HOUR, { section: "Old" })]);
      expect((await snapshot()).readings[COURSE_ID]).toMatchObject({ section: "New", at: NOW - HOUR });
      await sync([place(NOW - 30 * 60 * 1000, { section: "Newest" })]);
      expect((await snapshot()).readings[COURSE_ID]).toMatchObject({ section: "Newest" });
    });

    it("lets a later clear remove the place, and keeps an older place from bringing it back", async () => {
      await sync([place(NOW - 3 * HOUR)]);
      await sync([clearPlace(NOW - HOUR)]);
      expect((await snapshot()).readings).toEqual({});
      await sync([place(NOW - 2 * HOUR)]);
      expect((await snapshot()).readings).toEqual({});
      await sync([place(NOW - 30 * 60 * 1000)]);
      expect((await snapshot()).readings[COURSE_ID]).toBeDefined();
    });

    it("keeps a clear that arrives before the older place it clears", async () => {
      // One device placed at -3h and cleared at -1h. The two arrive the other way round.
      await sync([clearPlace(NOW - HOUR)]);
      await sync([place(NOW - 3 * HOUR)]);
      expect((await snapshot()).readings).toEqual({});
    });

    it("lets the latest save or unsave win, and an old device cannot bring a removed bookmark back", async () => {
      await sync([save(NOW - 3 * HOUR)]);
      await sync([save(NOW - 4 * HOUR, false)]);
      expect((await snapshot()).saved).toHaveLength(1);
      await sync([save(NOW - 2 * HOUR, false)]);
      expect((await snapshot()).saved).toEqual([]);
      await sync([save(NOW - 150 * 60 * 1000)]);
      expect((await snapshot()).saved).toEqual([]);
      await sync([save(NOW - HOUR)]);
      expect((await snapshot()).saved).toHaveLength(1);
      // The row remembers that it was removed once.
      const [row] = await lessons();
      expect(row.saved["motion-graphs"]).toMatchObject({ saved: true });
    });

    it("keeps two sections of one lesson, and two lessons, apart", async () => {
      await sync([save(NOW - 3 * HOUR), save(NOW - 2 * HOUR, true, { section: "equations" }), read_("2.1", true, NOW - HOUR), read_("3.1", true, NOW - HOUR)]);
      await sync([save(NOW - HOUR, false, { section: "equations" })]);
      const snap = await snapshot();
      expect(snap.saved.map((s) => s.section)).toEqual(["motion-graphs"]);
      expect(Object.keys(snap.marks[COURSE_ID]).sort()).toEqual(["2.1", "3.1"]);
    });

    it("sets nothing from the future: a wrong clock can't win over every later change", async () => {
      await sync([read_("2.1", true, NOW + 365 * DAY)]);
      expect((await snapshot()).marks[COURSE_ID]["2.1"]).toBe(NOW);
      vi.setSystemTime(NOW + HOUR);
      await sync([read_("2.1", false, NOW + 2 * HOUR)]);
      expect((await snapshot()).marks).toEqual({});
      const [row] = await lessons();
      expect(row.readAt).toBe(NOW + HOUR);
    });

    it("clamps the time of a place and a bookmark too", async () => {
      await sync([place(NOW + 10 * DAY), save(NOW + 10 * DAY, true, { at: NOW + 10 * DAY })]);
      const snap = await snapshot();
      expect(snap.readings[COURSE_ID].at).toBe(NOW);
      expect(snap.saved[0].at).toBeLessThanOrEqual(NOW);
    });

    it("sends the same again as no change at all", async () => {
      const ops = [read_("2.1", true, NOW - 3 * HOUR), place(NOW - 2 * HOUR), save(NOW - HOUR), read_("3.1", false, NOW - HOUR)];
      await sync(ops);
      const first = await everything();
      const shot = await snapshot();
      for (let i = 0; i < 3; i++) await sync(ops);
      expect(await everything()).toEqual(first);
      expect(await snapshot()).toEqual(shot);
    });

    it("sends the same again at once as no change at all", async () => {
      const ops = [read_("2.1", true, NOW - 3 * HOUR), place(NOW - 2 * HOUR), save(NOW - HOUR)];
      const all = await Promise.all(Array.from({ length: 5 }, () => sync(ops)));
      expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      expect(await lessons()).toHaveLength(1);
      expect((await snapshot()).saved).toHaveLength(1);
    });

    it("ignores a course, topic, place or section the site doesn't have", async () => {
      await sync([
        read_("2.1", true, NOW - HOUR, "cambridge/zzzz/0000"),
        read_("9.9", true, NOW - HOUR),
        read_("2.1", true, NOW - HOUR, "aqa/physics/7408"),
        place(NOW - HOUR, { topicId: "9.9" }),
        place(NOW - HOUR, {}, "aqa/physics/7408"),
        place(NOW - HOUR, { path: "/learn/aqa/as-level/physics/7408/mechanics/forces" }),
        save(NOW - HOUR, true, { section: "no-such-section" }),
        save(NOW - HOUR, true, { topicId: "9.9" }),
        save(NOW - HOUR, true, { course: "cambridge/physics/9702/2028-2030" }),
      ]);
      expect((await sync()).status).toBe(200);
      expect(await counts()).toEqual(EMPTY);
      expect(await snapshot()).toEqual({ sets: [], checks: {}, seen: {}, marks: {}, pages: {}, readings: {}, saved: [] });
    });

    it("ignores a place whose address is not the lesson it names", async () => {
      await sync([place(NOW - HOUR, { path: "/learn/cambridge/as-level/physics/9702/nowhere/nothing" })]);
      expect((await snapshot()).readings).toEqual({});
      expect(await lessons()).toEqual([]);
    });

    it("keeps what it is told about the good ones when others in the same request are ignored", async () => {
      await sync([read_("9.9", true, NOW - HOUR), read_("2.1", true, NOW - HOUR), save(NOW - HOUR, true, { section: "no-such-section" })]);
      const snap = await snapshot();
      expect(snap.marks).toEqual({ [COURSE_ID]: { "2.1": NOW - HOUR } });
      expect(snap.saved).toEqual([]);
    });

    it("shortens a long title", async () => {
      await sync([place(NOW - HOUR, { title: "t".repeat(500) })]);
      expect((await snapshot()).readings[COURSE_ID].title).toHaveLength(200);
    });
  });

  /* ------------------------------------ Answers ------------------------------------ */

  describe("answers imported from a device", () => {
    const guest = (at = NOW - 3 * DAY) => [
      attempt("p21-ball-slope", false, at, { set: "guest-1" }),
      attempt("p21-robot", true, at + 60_000, { set: "guest-1", extra: true }),
      attempt("p21-swimmer", true, at + 2 * DAY, { set: "guest-2" }),
      attempt("p21-cyclist", false, at + 2 * DAY + 60_000, { set: "guest-2" }),
    ];

    it("are marked again by the server, which decides what is right", async () => {
      await sync(guest());
      const rows = await Attempt.find({ userId: student }).sort({ at: 1 }).lean<Record<string, any>[]>();
      expect(rows.map((r) => [r.question, r.correct])).toEqual([
        ["p21-ball-slope", false],
        ["p21-robot", true],
        ["p21-swimmer", true],
        ["p21-cyclist", false],
      ]);
      expect(rows.map((r) => r.marks)).toEqual([0, 1, 1, 0]);
      expect(rows.map((r) => r.kind)).toEqual(["first", "retry", "first", "first"]);
      expect(rows[0]).toMatchObject({ misconception: "distance-as-displacement", skill: "signed-area", topicId: "2.1", course: COURSE });
    });

    it("work out what to check tomorrow, from the day each was given", async () => {
      await sync(guest());
      const followUps = await FollowUp.find({ userId: student }).sort({ skill: 1 }).lean<Record<string, any>[]>();
      expect(followUps.map((f) => [f.skill, f.open, f.due])).toEqual([
        ["distance-displacement", true, "2026-12-21"],
        ["signed-area", true, "2026-12-19"],
      ]);
    });

    it("count a study day for each day they were given", async () => {
      await sync(guest());
      const days = await Activity.find({ userId: student }).sort({ day: 1 }).lean<Record<string, any>[]>();
      expect(days.map((d) => [d.day, d.counts.questions])).toEqual([
        ["2026-12-18", 2],
        ["2026-12-20", 2],
      ]);
      expect(days.every((d) => !d.counts.cards)).toBe(true);
    });

    it("are not imported twice: the second import changes nothing, however it is ordered", async () => {
      const ops = guest();
      await sync(ops);
      const first = await everything();
      await sync(ops);
      await sync([...ops].reverse());
      await sync([ops[2], ops[0]]);
      expect(await everything()).toEqual(first);
    });

    it("are not imported twice when sent at once", async () => {
      const ops = guest();
      await Promise.all([sync(ops), sync(ops), sync([...ops].reverse())]);
      expect(await Attempt.countDocuments({ userId: student })).toBe(4);
      const days = await Activity.find({ userId: student }).sort({ day: 1 }).lean<Record<string, any>[]>();
      expect(days.map((d) => d.counts.questions)).toEqual([2, 2]);
    });

    it("count a question only once even when the device sent it under two submission IDs", async () => {
      const a = attempt("p21-swimmer", true, NOW - HOUR, { set: "same" });
      const b = attempt("p21-swimmer", false, NOW - HOUR + 1000, { set: "same" });
      await sync([a, b]);
      const rows = await Attempt.find({ userId: student }).lean<Record<string, any>[]>();
      expect(rows).toHaveLength(1);
      expect(rows[0].submission).toBe((a as { submission: string }).submission);
      expect(rows[0].correct).toBe(true);
    });

    it("skip an answer that can't be marked or a question that is gone, and keep the rest", async () => {
      await sync([
        attempt("p21-ball-slope", true, NOW - HOUR, { answer: {} }),
        attempt("p21-swimmer", true, NOW - HOUR, { id: "p21-nope", answer: { choice: "a" } }),
        attempt("p21-swimmer", true, NOW - HOUR, { revision: 9 }),
        attempt("p21-swimmer", true, NOW - HOUR, { answer: { choice: "z" } }),
        attempt("p21-cyclist", true, NOW - HOUR, { course: "cambridge/physics/9702/2028-2030" }),
        attempt("p21-cyclist", false, NOW - HOUR),
      ]);
      expect((await Attempt.find({ userId: student }).lean<Record<string, any>[]>()).map((r) => r.question)).toEqual(["p21-cyclist"]);
    });

    it("keep the time they were given, within the last thirty days and not in the future", async () => {
      await sync([
        attempt("p21-swimmer", true, NOW - 100 * DAY, { set: "old" }),
        attempt("p21-cyclist", true, NOW + 5 * DAY, { set: "future" }),
        attempt("p21-lift", true, NOW - 2 * HOUR, { set: "recent" }),
      ]);
      const at = Object.fromEntries((await Attempt.find({ userId: student }).lean<Record<string, any>[]>()).map((r) => [r.set, r.at.getTime()]));
      expect(at.old).toBe(NOW - 30 * DAY);
      expect(at.future).toBe(NOW);
      expect(at.recent).toBe(NOW - 2 * HOUR);
    });

    it("use the student's time zone for each day, and remember a real one", async () => {
      await sync([attempt("p21-swimmer", true, Date.parse("2026-12-21T20:00:00Z"), { set: "auckland" })], { timeZone: "Pacific/Auckland" });
      expect((await Attempt.findOne({ userId: student }).lean<Record<string, any>>())?.day).toBe("2026-12-22");
      expect((await Settings.findOne({ userId: student }).lean<Record<string, any>>())?.timeZone).toBe("Pacific/Auckland");
      await sync([attempt("p21-cyclist", true, Date.parse("2026-12-21T20:00:00Z"), { set: "nowhere" })], { timeZone: "Mars/Olympus" });
      expect((await Attempt.findOne({ userId: student, question: "p21-cyclist" }).lean<Record<string, any>>())?.day).toBe("2026-12-22");
      expect((await Settings.findOne({ userId: student }).lean<Record<string, any>>())?.timeZone).toBe("Pacific/Auckland");
    });

    it("don't touch another account that imports the same answers", async () => {
      const ops = guest();
      await sync(ops);
      const mine = await everything(student);
      const other = newSignedIn();
      await sync(ops, {}, other);
      expect(await everything(student)).toEqual(mine);
      expect(await counts(other)).toMatchObject({ attempts: 4, followUps: 2 });
      expect((await Attempt.find({ userId: other }).lean<Record<string, any>[]>()).every((r) => String(r.userId) === other)).toBe(true);
      // Importing for the second account again does not touch the first either.
      await sync(ops, {}, other);
      expect(await everything(student)).toEqual(mine);
      expect(await counts(other)).toMatchObject({ attempts: 4 });
    });

    it("are never visible to another account's snapshot", async () => {
      await sync([...guest(), read_("2.1", true, NOW - HOUR), place(NOW - HOUR), save(NOW - HOUR), setOp()]);
      const other = newSignedIn();
      expect(await snapshot(other)).toEqual({ sets: [], checks: {}, seen: {}, marks: {}, pages: {}, readings: {}, saved: [] });
      expect(await counts(other)).toEqual(EMPTY);
    });

    it("tell the snapshot which questions were answered, and when", async () => {
      await sync(guest());
      const { seen } = await snapshot();
      expect(Object.keys(seen).sort()).toEqual(["p21-ball-slope", "p21-cyclist", "p21-robot", "p21-swimmer"]);
      expect(seen["p21-ball-slope"]).toBe(NOW - 3 * DAY);
    });
  });

  describe("questions answered inside a lesson", () => {
    it("are rebuilt as one check for the section, the extra questions following the first", async () => {
      const place_ = "check:2.1#motion-graphs";
      await sync([
        attempt("p21-robot", false, NOW - 3 * HOUR, { set: place_ }),
        attempt("p21-ball-slope", true, NOW - 2 * HOUR, { set: place_, extra: true }),
      ]);
      const { checks } = await snapshot();
      expect(Object.keys(checks)).toEqual(["2.1#motion-graphs"]);
      const check = checks["2.1#motion-graphs"];
      expect(check).toMatchObject({ id: "check", course: COURSE, topics: ["2.1"], section: "motion-graphs", index: 0, startedAt: NOW - 3 * HOUR, updatedAt: NOW - 2 * HOUR });
      expect(check.items.map((i) => [i.ref.id, i.retryOf ?? null, i.seen, i.attempt?.correct])).toEqual([
        ["p21-robot", null, "new", false],
        ["p21-ball-slope", "p21-robot", "new", true],
      ]);
      expect(check.items[0].attempt).toMatchObject({ answer: { choice: expect.any(String) }, hint: false, at: NOW - 3 * HOUR, misconception: expect.any(String) });
    });

    it("keep the checks of different sections and lessons apart", async () => {
      await sync([
        attempt("p21-robot", true, NOW - 3 * HOUR, { set: "check:2.1#motion-graphs" }),
        attempt("p21-swimmer", true, NOW - 3 * HOUR, { set: "check:2.1#quantities" }),
        attempt("p21-cyclist", true, NOW - 3 * HOUR, { set: "an-ordinary-set" }),
      ]);
      expect(Object.keys((await snapshot()).checks).sort()).toEqual(["2.1#motion-graphs", "2.1#quantities"]);
    });

    it("show the answer to a question's newer form in place of the older one", async () => {
      const place_ = "check:2.1#motion-graphs";
      await sync([
        attempt("p21-robot", false, NOW - 3 * HOUR, { set: place_ }),
        attempt("p21-ball-slope", true, NOW - 2 * HOUR, { set: place_, extra: true }),
      ]);
      const old = await Attempt.findOne({ userId: student, question: "p21-robot" }, { _id: 0, __v: 0 }).lean();
      await Attempt.create({ ...old, submission: uuid(), revision: 2, correct: true, kind: "repeat", at: new Date(NOW - HOUR) });
      const check = (await snapshot()).checks["2.1#motion-graphs"];
      expect(check.items.map((i) => [i.ref.id, i.ref.revision, i.retryOf ?? null, i.attempt?.correct])).toEqual([
        ["p21-robot", 2, null, true],
        ["p21-ball-slope", 1, "p21-robot", true],
      ]);
      expect(check.updatedAt).toBe(NOW - HOUR);
    });

    it("show a repeat as one", async () => {
      await sync([attempt("p21-robot", true, NOW - 3 * HOUR, { set: "first" })]);
      await sync([attempt("p21-robot", true, NOW - 2 * HOUR, { set: "check:2.1#motion-graphs" })]);
      expect((await snapshot()).checks["2.1#motion-graphs"].items[0]).toMatchObject({ seen: "repeat" });
    });
  });

  describe("sets", () => {
    it("round-trip joined with their answers, and keep no answer in the set itself", async () => {
      const op = setOp();
      const set = setOf(op);
      const one = attempt("p21-ball-slope", false, NOW - 30 * 60 * 1000, { set: set.id });
      const two = attempt("p21-swimmer", true, NOW - 20 * 60 * 1000, { set: set.id });
      await sync([op, one, two]);
      const [saved] = (await snapshot()).sets;
      expect(saved).toMatchObject({ id: set.id, course: COURSE, topics: ["2.1"], index: 0, startedAt: set.startedAt, updatedAt: set.updatedAt });
      expect(saved.items.map((i) => [i.ref.id, i.attempt?.correct ?? null])).toEqual([
        ["p21-ball-slope", false],
        ["p21-swimmer", true],
        ["p21-cyclist", null],
      ]);
      expect(saved.items[0].attempt).toEqual({
        submission: (one as { submission: string }).submission,
        answer: { text: "9", unit: "m" },
        correct: false,
        hint: false,
        misconception: "distance-as-displacement",
        at: NOW - 30 * 60 * 1000,
      });
      const [row] = await PracticeSet.find({ userId: student }).lean<Record<string, any>[]>();
      expect(JSON.stringify(row.state)).not.toMatch(/attempt|draft|correct|submission/);
      expect(row.state.items).toHaveLength(3);
    });

    it("show an answer given to the same question in another set, only in the set it was given in", async () => {
      const a = setOp();
      const b = setOp();
      await sync([a, b, attempt("p21-swimmer", true, NOW - HOUR, { set: setOf(a).id })]);
      const { sets } = await snapshot();
      const get = (id: string) => sets.find((s) => s.id === id)!;
      expect(get(setOf(a).id).items.find((i) => i.ref.id === "p21-swimmer")?.attempt?.correct).toBe(true);
      expect(get(setOf(b).id).items.find((i) => i.ref.id === "p21-swimmer")?.attempt).toBeUndefined();
    });

    it("keep the newer place when an older copy arrives later", async () => {
      const id = uuid();
      await sync([setOp({ id, index: 2, updatedAt: NOW - HOUR })]);
      await sync([setOp({ id, index: 1, updatedAt: NOW - 2 * HOUR })]);
      expect((await snapshot()).sets[0]).toMatchObject({ index: 2, updatedAt: NOW - HOUR });
      await sync([setOp({ id, index: 3, updatedAt: NOW - 30 * 60 * 1000 })]);
      expect((await snapshot()).sets[0]).toMatchObject({ index: 3 });
      expect(await PracticeSet.countDocuments({ userId: student })).toBe(1);
    });

    it("sent the same again, or at once, are one set", async () => {
      const op = setOp();
      await Promise.all([sync([op]), sync([op]), sync([op])]);
      await sync([op]);
      expect(await PracticeSet.countDocuments({ userId: student })).toBe(1);
    });

    it("clamp a time from the future, in the set as it comes back as well as in its order", async () => {
      await sync([setOp({ updatedAt: NOW + 5 * DAY, startedAt: NOW + 5 * DAY })]);
      const [row] = await PracticeSet.find({ userId: student }).lean<Record<string, any>[]>();
      expect(row.updatedAt.getTime()).toBe(NOW);
      // A device with a wrong clock must not win every later merge by what the set says about itself.
      expect((await snapshot()).sets[0].updatedAt).toBeLessThanOrEqual(NOW);
    });

    it("come back newest first, at most the twenty a device keeps", async () => {
      for (let i = 0; i < 23; i++) await sync([setOp({ updatedAt: NOW - (30 - i) * HOUR, startedAt: NOW - 40 * HOUR })]);
      const { sets } = await snapshot();
      expect(sets).toHaveLength(20);
      expect(sets.map((s) => s.updatedAt)).toEqual([...sets.map((s) => s.updatedAt)].sort((a, b) => b - a));
      expect(await PracticeSet.countDocuments({ userId: student })).toBe(23);
    });

    it("for a course without practice are ignored", async () => {
      await sync([setOp({ course: "cambridge/physics/9702/2028-2030" }), setOp({ course: "nonsense" })]);
      expect(await PracticeSet.countDocuments({ userId: student })).toBe(0);
    });

    it("belong to the account that sent them", async () => {
      const op = setOp();
      await sync([op]);
      const other = newSignedIn();
      await sync([op], {}, other);
      expect((await snapshot(other)).sets).toHaveLength(1);
      signIn(student);
      expect((await snapshot(student)).sets).toHaveLength(1);
      expect(await PracticeSet.countDocuments({ id: setOf(op).id })).toBe(2);
      signIn(other);
      await sync([setOp({ id: setOf(op).id, index: 2, updatedAt: NOW - 10 * 60 * 1000 })], {}, other);
      signIn(student);
      expect((await snapshot(student)).sets[0].index).toBe(0);
    });

    it("can come back without a withdrawn question's answer counting for anything", async () => {
      const op = setOp();
      await sync([op, attempt("p21-swimmer", true, NOW - HOUR, { set: setOf(op).id })]);
      const [saved] = (await snapshot()).sets;
      expect(saved.items.filter((i) => i.attempt)).toHaveLength(1);
    });
  });

  describe("a day's study from sync", () => {
    it("is not changed for flashcards: imported practice gives no card counts", async () => {
      await sync([attempt("p21-swimmer", true, NOW - HOUR), attempt("p21-cyclist", false, NOW - 30 * 60 * 1000)]);
      const rows = await Activity.find({ userId: student }).lean<Record<string, any>[]>();
      expect(rows).toHaveLength(1);
      expect(rows[0].counts).toMatchObject({ questions: 2 });
      expect(rows[0].counts.cards ?? 0).toBe(0);
    });

    it("is not changed by reading: marks, places and bookmarks never make a study day", async () => {
      await sync([read_("2.1", true, NOW - HOUR), place(NOW - HOUR), save(NOW - HOUR)]);
      expect(await Activity.countDocuments({ userId: student })).toBe(0);
    });
  });
});
