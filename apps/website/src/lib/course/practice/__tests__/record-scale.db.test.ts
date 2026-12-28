// @vitest-environment node
// The second independent review asked for the saved-answer reads to be measured
// at a larger scale than record-cost.db.test.ts does: one student with up to
// 50,000 answers, in a collection that also holds 100,000 answers of 200 other
// students. Slow, so it runs only when asked for:
//
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 RUN_SCALE=1 \
//     pnpm exec vitest run src/lib/course/practice/__tests__/record-scale.db.test.ts
//
// It counts what the database examined with its own profiler, times each call
// several times over, and reads the query plans. The times are from one
// computer with the database in memory: they order the calls, and say nothing
// about a production server.
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { findEntry } from "../../registry";
import { COURSE, assertTestDatabase, newStudent, uuid, wrongAnswer } from "./db-helpers";

const enabled = process.env.RUN_DB_TESTS === "1" && process.env.RUN_SCALE === "1";

vi.mock("server-only", () => ({}));

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-21T12:00:00Z");
const TODAY = "2026-12-21";
const SIZES = [5_000, 20_000, 50_000];
const CROWD = { students: 200, each: 500 };
const TIMES = 9;

type Op = { op: string; docsExamined?: number; keysExamined?: number; nreturned?: number; responseLength?: number; command?: Record<string, unknown>; planSummary?: string };

describe.skipIf(!enabled)("saved answers at scale (test database)", () => {
  let Attempt: typeof import("@/models/practiceAttempt").default;
  let FollowUp: typeof import("@/models/practiceFollowUp").default;
  let Activity: typeof import("@/models/studyActivity").default;
  let record: typeof import("../record");
  let notebook: typeof import("../notebook");
  let sync: typeof import("@/lib/study/sync-server");
  let live: Awaited<ReturnType<typeof import("../../content/live").freshCourse>>;
  let db: mongoose.mongo.Db;
  const made: mongoose.Types.ObjectId[] = [];

  const profiled = async <T>(run: () => Promise<T>) => {
    await db.command({ profile: 0 });
    await db.collection("system.profile").drop().catch(() => {});
    await db.command({ profile: 2 });
    const value = await run();
    await db.command({ profile: 0 });
    const ops = (await db.collection("system.profile").find({ ns: `${db.databaseName}.practiceattempts` }).toArray()) as unknown as Op[];
    const read = ops.filter((o) => o.op === "query" || o.op === "getmore" || (o.op === "command" && ("aggregate" in (o.command ?? {}) || "count" in (o.command ?? {}))));
    const sum = (field: "docsExamined" | "keysExamined" | "responseLength") => read.reduce((n, o) => n + (o[field] ?? 0), 0);
    return { value, calls: read.length, examined: sum("docsExamined"), keys: sum("keysExamined"), kB: Math.round(sum("responseLength") / 102.4) / 10, plans: [...new Set(read.map((o) => o.planSummary).filter(Boolean))] };
  };
  /** Median and slowest-but-one of several runs, in milliseconds. */
  const timed = async (run: () => Promise<unknown>) => {
    const ms: number[] = [];
    for (let i = 0; i < TIMES; i++) {
      const started = performance.now();
      await run();
      ms.push(performance.now() - started);
    }
    ms.sort((a, b) => a - b);
    return { p50: Math.round(ms[Math.floor(TIMES / 2)] * 10) / 10, p90: Math.round(ms[TIMES - 2] * 10) / 10 };
  };

  const history = async (userId: string, count: number) => {
    const questions = live.banks[0].questions.filter((q) => q.revision === 1);
    const id = new mongoose.Types.ObjectId(userId);
    made.push(id);
    const row = (i: number) => {
      const q = questions[i % questions.length];
      const at = new Date(NOW - (1 + (i % 300)) * DAY - i * 1000);
      return {
        userId: id,
        submission: uuid(),
        set: uuid(),
        course: COURSE,
        topicId: q.topicId,
        section: live.banks[0].skills.find((s) => s.id === q.skill)!.section,
        skill: q.skill,
        point: q.points[0],
        question: q.id,
        revision: 1,
        answer: { choice: "a" },
        hint: false,
        correct: i % 3 !== 0,
        marks: 1,
        kind: i < questions.length ? "first" : "repeat",
        at,
        day: at.toISOString().slice(0, 10),
      };
    };
    for (let i = 0; i < count; i += 2000) await Attempt.insertMany(Array.from({ length: Math.min(2000, count - i) }, (_, k) => row(i + k)), { ordered: false });
    const skill = questions.find((q) => q.id === "p21-swimmer")!.skill;
    return { onIdea: Array.from({ length: count }, (_, i) => questions[i % questions.length].skill).filter((s) => s === skill).length };
  };
  const missOne = (userId: string) =>
    record.recordAttempts(userId, live, [{ submission: uuid(), set: uuid(), id: "p21-swimmer", revision: 1, answer: wrongAnswer("p21-swimmer"), hint: false, at: NOW }], "UTC");

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    await (await import("@/lib/mongodb")).default();
    db = mongoose.connection.db!;
    Attempt = (await import("@/models/practiceAttempt")).default;
    FollowUp = (await import("@/models/practiceFollowUp")).default;
    Activity = (await import("@/models/studyActivity")).default;
    await Promise.all([Attempt.init(), FollowUp.init(), Activity.init()]);
    record = await import("../record");
    notebook = await import("../notebook");
    sync = await import("@/lib/study/sync-server");
    live = await (await import("../../content/live")).freshCourse(findEntry(COURSE)!);
  }, 120_000);
  afterAll(async () => {
    if (!db) return;
    await db.command({ profile: 0 }).catch(() => {});
    await db.collection("system.profile").drop().catch(() => {});
    for (let i = 0; i < made.length; i += 50) {
      const ids = made.slice(i, i + 50);
      await Promise.all([Attempt.deleteMany({ userId: { $in: ids } }), FollowUp.deleteMany({ userId: { $in: ids } }), Activity.deleteMany({ userId: { $in: ids } })]);
    }
    vi.unstubAllEnvs();
    await mongoose.disconnect();
  }, 300_000);

  it("reads one student's answers by index however many other answers the collection holds", async () => {
    for (let i = 0; i < CROWD.students; i++) await history(newStudent(), CROWD.each);
    const table: Record<string, unknown>[] = [];
    for (const count of SIZES) {
      const me = newStudent();
      const mine = await history(me, count);
      const save = await profiled(() => missOne(me));
      const open = await profiled(() => notebook.accountNotebook(me, live, { today: TODAY }));
      const seen = await profiled(() => record.seenQuestions(me, COURSE));
      const snapshot = await profiled(() => sync.readSnapshot(me));
      const all = await profiled(() => record.readAttempts(me, COURSE));
      const ms = {
        save: await timed(() => missOne(me)),
        notebook: await timed(() => notebook.accountNotebook(me, live, { today: TODAY })),
        seen: await timed(() => record.seenQuestions(me, COURSE)),
        snapshot: await timed(() => sync.readSnapshot(me)),
      };
      table.push({
        "answers saved": count,
        "on the idea": mine.onIdea,
        "others in the collection": CROWD.students * CROWD.each,
        "save one: examined": save.examined,
        "save one: ms p50/p90": `${ms.save.p50}/${ms.save.p90}`,
        "notebook: examined": open.examined,
        "notebook: kB": open.kB,
        "notebook: ms p50/p90": `${ms.notebook.p50}/${ms.notebook.p90}`,
        "seen list: examined": seen.examined,
        "seen list: ms p50/p90": `${ms.seen.p50}/${ms.seen.p90}`,
        "sign-in snapshot: examined": snapshot.examined,
        "sign-in snapshot: kB": snapshot.kB,
        "sign-in snapshot: ms p50/p90": `${ms.snapshot.p50}/${ms.snapshot.p90}`,
        "whole history: kB": all.kB,
        plans: [...new Set([...save.plans, ...open.plans, ...seen.plans, ...snapshot.plans])],
      });
      // Saving one answer reads that idea's answers twice, plus today's count. Never the whole history, never anyone else's.
      expect(save.examined).toBeLessThanOrEqual(mine.onIdea * 2 + 4);
      // Each of the others goes through this student's own answers a bounded number of times, and no one else's.
      expect(seen.examined).toBeLessThanOrEqual(count + 2);
      expect(open.examined).toBeLessThanOrEqual((count + 2) * 3);
      expect(snapshot.examined).toBeLessThanOrEqual((count + 2) * 3);
      // No call walks the collection.
      for (const plan of [...save.plans, ...open.plans, ...seen.plans, ...snapshot.plans, ...all.plans]) expect(plan).not.toContain("COLLSCAN");
    }
    console.info("SCALE MEASURED " + JSON.stringify(table));
  }, 1_500_000);
});
