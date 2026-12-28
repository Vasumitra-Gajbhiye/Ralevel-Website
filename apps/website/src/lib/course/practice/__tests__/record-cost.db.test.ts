// @vitest-environment node
// Phase 7.5.6b, audit A14: what saving one answer and opening the notebook read
// from a student's saved answers, as that student's history grows and as other
// students' histories grow. Counted by the database's own profiler, on the real
// calls. The numbers are from the local test database on one computer.
//
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 \
//     pnpm exec vitest run src/lib/course/practice/__tests__/record-cost.db.test.ts
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { findEntry } from "../../registry";
import { COURSE, assertTestDatabase, newStudent, uuid, wrongAnswer } from "./db-helpers";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-21T12:00:00Z");
const TODAY = "2026-12-21";

type Op = { op: string; docsExamined?: number; keysExamined?: number; nreturned?: number; responseLength?: number; millis?: number; command?: Record<string, unknown> };

describe.skipIf(!enabled)("what a student's saved answers cost to read (test database)", () => {
  let Attempt: typeof import("@/models/practiceAttempt").default;
  let FollowUp: typeof import("@/models/practiceFollowUp").default;
  let Activity: typeof import("@/models/studyActivity").default;
  let record: typeof import("../record");
  let notebook: typeof import("../notebook");
  let live: Awaited<ReturnType<typeof import("../../content/live").freshCourse>>;
  let db: mongoose.mongo.Db;
  const made: string[] = [];

  /** Everything the database did to saved answers while `run` ran: only reads are summed. */
  const reads = async <T>(run: () => Promise<T>) => {
    await db.command({ profile: 0 });
    await db.collection("system.profile").drop().catch(() => {});
    await db.command({ profile: 2 });
    const started = performance.now();
    const value = await run();
    const ms = performance.now() - started;
    await db.command({ profile: 0 });
    const ops = (await db.collection("system.profile").find({ ns: `${db.databaseName}.practiceattempts` }).toArray()) as unknown as Op[];
    // A long list comes back in batches, and each further batch is its own line.
    const read = ops.filter((o) => o.op === "query" || o.op === "getmore" || (o.op === "command" && ("aggregate" in (o.command ?? {}) || "count" in (o.command ?? {}))));
    const sum = (field: "docsExamined" | "keysExamined" | "nreturned" | "responseLength") => read.reduce((n, o) => n + (o[field] ?? 0), 0);
    return { value, ms, calls: read.length, examined: sum("docsExamined"), keys: sum("keysExamined"), returned: sum("nreturned"), bytes: sum("responseLength") };
  };

  /** `count` saved answers for one student, spread over every idea and question, on days before today. */
  const history = async (userId: string, count: number) => {
    const questions = live.banks[0].questions.filter((q) => q.revision === 1);
    const rows = Array.from({ length: count }, (_, i) => {
      const q = questions[i % questions.length];
      const at = new Date(NOW - (1 + (i % 60)) * DAY - i * 1000);
      return {
        userId: new mongoose.Types.ObjectId(userId),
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
        correct: true,
        marks: 1,
        kind: i < questions.length ? "first" : "repeat",
        at,
        day: at.toISOString().slice(0, 10),
      };
    });
    for (let i = 0; i < rows.length; i += 1000) await Attempt.insertMany(rows.slice(i, i + 1000), { ordered: false });
    return { perSkill: (skill: string) => rows.filter((r) => r.skill === skill).length };
  };
  const student = () => {
    const id = newStudent();
    made.push(id);
    return id;
  };
  /** One wrong answer on a new question today, saved the way a signed-in student's is. */
  const missOne = (userId: string, id = "p21-swimmer") =>
    record.recordAttempts(userId, live, [{ submission: uuid(), set: uuid(), id, revision: 1, answer: wrongAnswer(id), hint: false, at: NOW }], "UTC");

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    db = mongoose.connection.db!;
    Attempt = (await import("@/models/practiceAttempt")).default;
    FollowUp = (await import("@/models/practiceFollowUp")).default;
    Activity = (await import("@/models/studyActivity")).default;
    await Promise.all([Attempt.init(), FollowUp.init(), Activity.init()]);
    record = await import("../record");
    notebook = await import("../notebook");
  });
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    live = await (await import("../../content/live")).freshCourse(findEntry(COURSE)!);
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    const ids = made.splice(0).map((id) => new mongoose.Types.ObjectId(id));
    await Promise.all([Attempt.deleteMany({ userId: { $in: ids } }), FollowUp.deleteMany({ userId: { $in: ids } }), Activity.deleteMany({ userId: { $in: ids } })]);
  });
  afterAll(async () => {
    if (!db) return;
    await db.command({ profile: 0 }).catch(() => {});
    await db.collection("system.profile").drop().catch(() => {});
    await mongoose.disconnect();
  });

  it("saving one answer reads that student's answers on that one idea, and no one else's", async () => {
    const me = student();
    const mine = await history(me, 600);
    const skill = live.banks[0].questions.find((q) => q.id === "p21-swimmer")!.skill;
    const alone = await reads(() => missOne(me));
    expect(alone.value.size).toBe(1);
    const onSkill = mine.perSkill(skill);
    // Read before saving and again after it, plus today's count for the weekly goal.
    expect(alone.examined).toBeGreaterThanOrEqual(onSkill * 2);
    expect(alone.examined).toBeLessThanOrEqual(onSkill * 2 + 4);
    expect(alone.examined).toBeLessThan(600 / 4);

    // Thirty other students with 100 answers each change nothing about what this one costs.
    for (let i = 0; i < 30; i++) await history(student(), 100);
    const other = student();
    const theirs = await history(other, 600);
    const crowded = await reads(() => missOne(other));
    expect(crowded.examined).toBeLessThanOrEqual(theirs.perSkill(skill) * 2 + 4);
    expect(crowded.keys).toBeLessThanOrEqual(theirs.perSkill(skill) * 2 + 8);
  }, 120_000);

  it("the notebook reads the open ideas' answers, and goes through that student's whole course twice", async () => {
    const me = student();
    await history(me, 600);
    await missOne(me);
    for (let i = 0; i < 10; i++) await history(student(), 300);
    const opened = await reads(() => notebook.accountNotebook(me, live, { today: TODAY }));
    expect(opened.value.items.length).toBeGreaterThan(0);
    // The seen-questions list and the first-try score each go through every answer this student has in the course.
    expect(opened.examined).toBeGreaterThanOrEqual(601 * 2);
    expect(opened.examined).toBeLessThanOrEqual(601 * 3);
    // And never through anyone else's 3,000.
    expect(opened.keys).toBeLessThanOrEqual(601 * 3 + 16);
  }, 120_000);

  it("measures both as one student's history grows", async () => {
    const table: Record<string, unknown>[] = [];
    for (const count of [50, 500, 5000]) {
      const me = student();
      const mine = await history(me, count);
      const skill = live.banks[0].questions.find((q) => q.id === "p21-swimmer")!.skill;
      const save = await reads(() => missOne(me));
      const open = await reads(() => notebook.accountNotebook(me, live, { today: TODAY }));
      const seen = await reads(() => record.seenQuestions(me, COURSE));
      table.push({
        "answers saved": count,
        "on the idea": mine.perSkill(skill),
        "save one: read calls": save.calls,
        "save one: answers examined": save.examined,
        "save one: kB": Math.round(save.bytes / 102.4) / 10,
        "save one: ms": Math.round(save.ms),
        "notebook: answers examined": open.examined,
        "notebook: kB": Math.round(open.bytes / 102.4) / 10,
        "notebook: ms": Math.round(open.ms),
        "seen list: answers examined": seen.examined,
        "seen list: ms": Math.round(seen.ms),
      });
      expect(save.examined).toBeLessThanOrEqual(mine.perSkill(skill) * 2 + 4);
      expect(seen.examined).toBe(count + 1);
    }
    console.info("A14 RECORD MEASURED " + JSON.stringify(table));
  }, 180_000);
});
