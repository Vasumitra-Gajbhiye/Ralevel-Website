// Needs a disposable database:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/content/__tests__/drafts
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../../practice/__tests__/db-helpers";
import { findEntry } from "../../registry";
import { reconcile } from "../budget";
import { MAX_TRIES, type DraftJob } from "../draft-types";
import type { QuestionBody } from "../types";
import { approve } from "../workflow";
import { reviewer, writer } from "./helpers";

const enabled = process.env.RUN_DB_TESTS === "1";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({ expireDataTags: vi.fn(), revalidateDataTags: vi.fn() }));
vi.mock("@/lib/data/curriculum", () => ({ getGlossaryTerms: async () => Promise.reject(new Error("no glossary")) }));
vi.mock("@/lib/adminApiAuth", () => ({ authorizeAdminApi: vi.fn() }));
vi.mock("@/lib/admin-access/server", () => ({ canAccessSection: vi.fn() }));

const KEY = "cambridge/physics/9702/2025-2027" as const;
const entry = findEntry(KEY)!;
const brief = { task: "Read a graph that crosses zero", mistake: "Taking distance as displacement", source: "Syllabus page 17" };
const start = (over: Record<string, unknown> = {}) =>
  ({ course: KEY, topicId: "2.1", section: "motion-graphs", kind: "questions" as const, skills: ["signed-area"], brief, rehearsal: false, ...over }) as never;

describe.skipIf(!enabled)("AI drafting jobs (test database)", () => {
  let drafts: typeof import("../drafts");
  let store: typeof import("../store");
  let rehearse: typeof import("../rehearsal").rehearse;
  let recordings: typeof import("../recordings").QUESTION_RECORDINGS;
  const collection = (name: string) => mongoose.connection.collection(name);
  const wipe = () =>
    Promise.all([
      collection("courseitems").deleteMany({}),
      collection("coursedraftjobs").deleteMany({}),
      collection("flashcardagentcontrols").deleteMany({ _id: "courses" } as never),
    ]);
  const approveNotes = (ref = "motion-graphs") =>
    store.changeItem({ course: KEY, kind: "section", topicId: "2.1", ref }, 0, (i) => approve(i, reviewer, { revision: i.revisions.at(-1)!.revision }, new Date()));
  const job = async (id: string) => (await drafts.listJobs(KEY)).find((j) => j._id === id) as DraftJob;
  const handIn = (run: string, work: { jobId: string; taskId: string }, body: QuestionBody) =>
    drafts.handInDraft({ run, jobId: work.jobId, taskId: work.taskId, body: body as never, note: "n", source: "s" });

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    drafts = await import("../drafts");
    store = await import("../store");
    ({ rehearse } = await import("../rehearsal"));
    recordings = (await import("../recordings")).QUESTION_RECORDINGS;
  });
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    // Since Phase 7.5.6b a job that isn't a practice run needs the owner's spending limit. This one is
    // made up: these tests hand the work in themselves, no AI is called and nothing is spent.
    vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=2.00,in=3.00,out=15.00");
    await wipe();
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    if (!enabled) return;
    await wipe();
    await mongoose.disconnect();
  });

  it("rehearses a question set: two reach a reviewer after a correction, and the ambiguous one is held", async () => {
    await approveNotes();
    const { _id } = await drafts.startJob(entry, reviewer, start({ skills: Object.keys(recordings), rehearsal: true }));
    await rehearse();
    const done = await job(_id);
    expect(done.status).toBe("finished");
    const bySkill = Object.fromEntries(done.tasks.map((t) => [t.skill, t]));
    expect(bySkill["signed-area"]).toMatchObject({ state: "done", tries: 1 });
    expect(bySkill["gradient-acceleration"]).toMatchObject({ state: "done", tries: 1 });
    expect(bySkill["gradient-acceleration"].log[0].message).toContain("Solved without seeing it");
    expect(bySkill["reading-graphs"]).toMatchObject({ state: "held", tries: MAX_TRIES });

    const items = await store.listItems(KEY);
    const made = items.filter((i) => done.tasks.some((t) => t.ref === i.ref));
    expect(made).toHaveLength(2);
    for (const item of made) {
      expect(item).toMatchObject({ review: { status: "waiting" }, approvals: [] });
      expect(item.revisions[0]).toMatchObject({ origin: "ai", blind: { agrees: true } });
    }
  });

  it("rehearses a lesson section without touching what students have", async () => {
    await approveNotes("quantities");
    const { _id } = await drafts.startJob(entry, reviewer, start({ section: "quantities", kind: "notes", skills: [], rehearsal: true }));
    await rehearse();
    expect((await job(_id)).tasks[0].state).toBe("done");
    const item = (await store.getItem({ course: KEY, kind: "section", topicId: "2.1", ref: "quantities" }))!;
    // The code has three revisions of this section. The newest was approved, and the draft comes after it.
    expect(item.review).toEqual({ revision: 4, status: "waiting" });
    expect(item.approvals.map((a) => a.revision)).toEqual([3]);
  });

  it("never lets a run check its own draft, or shows the checker an answer", async () => {
    await approveNotes();
    await drafts.startJob(entry, reviewer, start());
    const [a, b] = [drafts.newRunId(), drafts.newRunId()];
    const work = await drafts.takeWork(a);
    if (work.work !== "draft") throw new Error(work.work);
    expect(await drafts.takeWork(b)).toMatchObject({ work: "none" });
    expect(await handIn(a, work, recordings["signed-area"].drafts[1])).toMatchObject({ result: "sent_for_check" });
    expect(await drafts.takeWork(a)).toMatchObject({ work: "none" });
    const check = await drafts.takeWork(b);
    expect(check.work).toBe("check");
    expect(Object.keys(check).sort()).toEqual(["format", "graph", "jobId", "kind", "prompt", "taskId", "units", "work"]);
  });

  it("stops at once when paused, and refuses work handed in late", async () => {
    await approveNotes();
    await drafts.startJob(entry, reviewer, start());
    const run = drafts.newRunId();
    const work = await drafts.takeWork(run);
    if (work.work !== "draft") throw new Error(work.work);
    await drafts.pauseDrafts(true, "Ann", "checking quality");
    await expect(handIn(run, work, recordings["signed-area"].drafts[1])).rejects.toThrow("paused");
    expect(await drafts.takeWork(run)).toMatchObject({ work: "none" });
    await drafts.pauseDrafts(false, "Ann");
    await drafts.cancelJob(KEY, work.jobId);
    await expect(handIn(run, work, recordings["signed-area"].drafts[1])).rejects.toThrow("isn’t yours");
  });

  it("needs a reviewer, approved notes, one job at a time and a recording to rehearse", async () => {
    await expect(drafts.startJob(entry, reviewer, start())).rejects.toThrow("notes first");
    await approveNotes();
    await expect(drafts.startJob(entry, writer, start())).rejects.toThrow("Only a reviewer");
    await expect(drafts.startJob(entry, reviewer, start({ rehearsal: true, skills: ["change-direction"] }))).rejects.toThrow("no recording");
    await expect(drafts.startJob(entry, reviewer, start({ skills: ["nope"] }))).rejects.toThrow("Choose skills");
    await drafts.startJob(entry, reviewer, start());
    await expect(drafts.startJob(entry, reviewer, start())).rejects.toThrow("still running");
  });

  it("won’t restart an old draft while another job runs, or touch another course’s job", async () => {
    await approveNotes();
    const old = await drafts.startJob(entry, reviewer, start({ skills: ["reading-graphs"], rehearsal: true }));
    await rehearse();
    const running = await drafts.startJob(entry, reviewer, start());
    await expect(drafts.retryTask(KEY, old._id, "1")).rejects.toThrow("still running");
    await expect(drafts.cancelJob("another/course", running._id)).rejects.toThrow("doesn’t exist");
  });

  it("starts one job at most when two people press Start together", async () => {
    await approveNotes();
    await Promise.allSettled([drafts.startJob(entry, reviewer, start()), drafts.startJob(entry, reviewer, start())]);
    expect((await drafts.listJobs(KEY)).filter((j) => j.status === "running").length).toBeLessThanOrEqual(1);
  });

  it("gives a held draft a fresh start when a person asks", async () => {
    await approveNotes();
    const { _id } = await drafts.startJob(entry, reviewer, start({ skills: ["reading-graphs"], rehearsal: true }));
    await rehearse();
    expect(await job(_id)).toMatchObject({ status: "finished", tasks: [{ state: "held" }] });
    await drafts.retryTask(KEY, _id, "1");
    expect(await job(_id)).toMatchObject({ status: "running", tasks: [{ state: "draft", tries: 0 }] });
  });
  // Phase 7.5.6b, audit A17. Every cost below is made up. No AI is called.
  describe("spending", () => {
    const good = () => recordings["signed-area"].drafts[1];

    it("keeps paid drafting off until the owner sets a limit, and lets a practice run through", async () => {
      await approveNotes();
      for (const unset of [undefined, "", "on", "limit=2.00"]) {
        vi.stubEnv("COURSE_DRAFT_BUDGET", unset);
        expect(drafts.paidRates()).toBeNull();
        await expect(drafts.startJob(entry, reviewer, start())).rejects.toThrow("Paid drafting is switched off");
      }
      expect(await drafts.listJobs(KEY)).toEqual([]);
      const practice = await drafts.startJob(entry, reviewer, start({ rehearsal: true, skills: ["reading-graphs"] }));
      expect(practice.budget).toMatchObject({ madeUp: true, spentMicros: 0 });
    });

    it("hands out no paid work, and restarts none, once the limit is taken away", async () => {
      await approveNotes();
      const { _id } = await drafts.startJob(entry, reviewer, start());
      const run = drafts.newRunId();
      vi.stubEnv("COURSE_DRAFT_BUDGET", undefined);
      expect(await drafts.takeWork(run)).toEqual({ work: "none", message: expect.stringContaining("Paid drafting is switched off") });
      expect((await job(_id)).tasks[0].lease).toBeNull();
      await expect(drafts.retryTask(KEY, _id, "1")).rejects.toThrow("Paid drafting is switched off");
    });

    it("hands a paid job to a person when paid drafting is switched off while it runs, counting the work still out", async () => {
      await approveNotes();
      const { _id } = await drafts.startJob(entry, reviewer, start());
      const run = drafts.newRunId();
      const work = await drafts.takeWork(run);
      if (work.work !== "draft") throw new Error(work.work);
      vi.stubEnv("COURSE_DRAFT_BUDGET", undefined);
      expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none", message: expect.stringContaining("switched off") });
      const stopped = await job(_id);
      // It used to stay "running", and block every other job on the course until someone stopped it.
      expect(stopped.status).toBe("finished");
      expect(stopped.tasks.every((t) => t.state === "held" && t.lease === null && t.log.at(-1)?.message === "Paid drafting was switched off, so the job can take no more work")).toBe(true);
      expect(stopped.budget).toMatchObject({ spentMicros: 120_000, lapsed: [{ run, why: "stopped" }] });
      await expect(handIn(run, work, recordings["signed-area"].drafts[1] as never)).rejects.toThrow("isn’t yours any more");
      // A practice run, which spends nothing, is no longer blocked by it.
      await expect(drafts.startJob(entry, reviewer, start({ rehearsal: true }))).resolves.toMatchObject({ status: "running" });
    });

    describe("a limit for 24 hours across every paid job", () => {
      const BIG = { inputTokens: 100_000, outputTokens: 20_000 }; // 600,000 at these prices
      const spendOnce = async (now: Date) => {
        const started = await drafts.startJob(entry, reviewer, start({ skills: ["signed-area", "reading-graphs", "gradient-acceleration"] }), now);
        const run = drafts.newRunId();
        const work = await drafts.takeWork(run, { now });
        if (work.work !== "draft") throw new Error(work.work);
        await drafts.handInDraft({ run, jobId: started._id, taskId: work.taskId, body: recordings["signed-area"].drafts[1] as never, note: "n", source: "s", usage: BIG }, now);
        return started._id;
      };
      const T0 = new Date("2026-12-22T09:00:00Z");
      const hours = (n: number) => new Date(T0.getTime() + n * 3_600_000);

      it("is one job's limit unless the owner gives a day's, so a second job the same day does not start", async () => {
        await approveNotes();
        vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=0.20,in=3.00,out=15.00");
        expect(drafts.paidDayLimit()).toBe(200_000);
        const first = await spendOnce(T0);
        expect((await job(first)).status).toBe("finished");
        await expect(drafts.startJob(entry, reviewer, start(), hours(1))).rejects.toThrow("limit for 24 hours across all jobs");
        await expect(drafts.startJob(entry, reviewer, start(), hours(23.9))).rejects.toThrow("limit for 24 hours");
        expect(await drafts.listJobs(KEY)).toHaveLength(1);
        // A practice run spends nothing and is not counted or stopped.
        const practice = await drafts.startJob(entry, reviewer, start({ rehearsal: true }), hours(1));
        await drafts.cancelJob(KEY, practice._id);
        // A day later the first job's spending has moved out of the 24 hours.
        await expect(drafts.startJob(entry, reviewer, start(), hours(24.1))).resolves.toMatchObject({ status: "running" });
      });

      it("hands out work in a second job only while the day has room, and leaves that job open", async () => {
        await approveNotes();
        // 600,000 is spent by the first job. The day allows 700,000: room for one more step set aside (120,000), not two.
        vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=0.20,in=3.00,out=15.00,day=0.70");
        expect(drafts.paidDayLimit()).toBe(700_000);
        await spendOnce(T0);
        const second = await drafts.startJob(entry, reviewer, start({ skills: ["signed-area", "reading-graphs", "gradient-acceleration"] }), hours(1));
        expect((await drafts.takeWork(drafts.newRunId(), { now: hours(1) })).work).toBe("draft");
        expect(await drafts.takeWork(drafts.newRunId(), { now: hours(1) })).toEqual({ work: "none", message: expect.stringContaining("limit for 24 hours across all jobs") });
        const waiting = await job(second._id);
        expect(waiting.status).toBe("running");
        expect(waiting.tasks.filter((t) => t.lease)).toHaveLength(1);
        expect(waiting.budget!.spentMicros).toBe(0);
        // Once the first job's spending is more than 24 hours old there is room again.
        expect((await drafts.takeWork(drafts.newRunId(), { now: hours(24.5) })).work).toBe("draft");
      });

      it("counts a job whose record can't be read at everything it shows, never at nothing", async () => {
        await approveNotes();
        vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=0.20,in=3.00,out=15.00");
        const first = await spendOnce(T0);
        // Its list of steps is gone, so nothing in it has a time any more. The total it still shows is counted.
        await collection("coursedraftjobs").updateOne({ _id: first } as never, { $set: { "budget.entries": "gone" } });
        await expect(drafts.startJob(entry, reviewer, start(), hours(1))).rejects.toThrow("limit for 24 hours");
      });

      it("keeps paid drafting off when the day's limit is below one job's, or isn't a sensible number", async () => {
        for (const raw of ["limit=2.00,in=3.00,out=15.00,day=1.00", "limit=2.00,in=3.00,out=15.00,day=501", "limit=2.00,in=3.00,out=15.00,day=", "limit=2.00,in=3.00,out=15.00,day=5,day=6", "limit=2.00,in=3.00,day=5"]) {
          vi.stubEnv("COURSE_DRAFT_BUDGET", raw);
          expect([raw, drafts.paidRates(), drafts.paidDayLimit()]).toEqual([raw, null, null]);
        }
      });
    });

    it("records a cost for every step of a practice run, at made-up prices, and they add up", async () => {
      await approveNotes();
      const { _id } = await drafts.startJob(entry, reviewer, start({ rehearsal: true, skills: ["signed-area", "reading-graphs", "gradient-acceleration"] }));
      await rehearse();
      const done = await job(_id);
      expect(done.status).toBe("finished");
      expect(done.steps).toBeGreaterThan(3);
      expect(done.budget!.madeUp).toBe(true);
      expect(done.budget!.entries.map((e) => e.step)).toEqual(Array.from({ length: done.steps }, (_, i) => i + 1));
      expect(done.budget!.entries.every((e) => e.micros > 0 && e.inputTokens > 0 && e.outputTokens > 0 && !e.reported)).toBe(true);
      expect(reconcile(done)).toMatchObject({ matches: true, missing: 0, over: false, steps: done.steps, entries: done.steps });
      // Drafting and checking are by different runs, and the record says which did what.
      expect(new Set(done.budget!.entries.map((e) => e.work))).toEqual(new Set(["draft", "check"]));
      expect(new Set(done.budget!.entries.filter((e) => e.work === "draft").map((e) => e.run)).size).toBe(1);
      expect(done.budget!.entries.filter((e) => e.work === "check").every((e) => e.run !== done.budget!.entries.find((d) => d.work === "draft")!.run)).toBe(true);
    });

    it("stops a job that goes over its limit: nothing more is handed out, and nothing reaches a reviewer", async () => {
      await approveNotes();
      const before = await collection("courseitems").countDocuments({});
      // Three questions, and a limit the first step is bound to pass.
      const { _id } = await drafts.startJob(entry, reviewer, start({ rehearsal: true, skills: ["signed-area", "reading-graphs", "gradient-acceleration"], budgetMicros: 1 }));
      await rehearse();
      const stopped = await job(_id);
      expect(stopped.status).toBe("finished");
      expect(stopped.steps).toBe(1);
      expect(stopped.budget!.entries).toHaveLength(1);
      expect(stopped.budget!.spentMicros).toBeGreaterThanOrEqual(stopped.budget!.limitMicros);
      expect(stopped.tasks.map((t) => t.state)).toEqual(["held", "held", "held"]);
      for (const task of stopped.tasks) expect(task.log.at(-1)?.message).toBe("The job reached its spending limit");
      expect(reconcile(stopped)).toMatchObject({ matches: true, over: true });
      expect(await drafts.takeWork(drafts.newRunId(), { rehearsal: true })).toMatchObject({ work: "none" });
      expect(await collection("courseitems").countDocuments({})).toBe(before);
      // Trying again never tops the limit up.
      await expect(drafts.retryTask(KEY, _id, "1")).rejects.toThrow("spending limit");
    });

    it("passes its limit by one step at most", async () => {
      await approveNotes();
      const { _id } = await drafts.startJob(entry, reviewer, start({ rehearsal: true, skills: ["signed-area", "reading-graphs", "gradient-acceleration"] }));
      await rehearse();
      const whole = await job(_id);
      const costs = whole.budget!.entries.map((e) => e.micros);
      const limit = costs[0] + costs[1] + 1;
      await wipe();
      await approveNotes();
      const second = await drafts.startJob(entry, reviewer, start({ rehearsal: true, skills: ["signed-area", "reading-graphs", "gradient-acceleration"], budgetMicros: limit }));
      await rehearse();
      const stopped = await job(second._id);
      expect(stopped.steps).toBe(3);
      expect(stopped.budget!.spentMicros).toBeGreaterThanOrEqual(limit);
      expect(stopped.budget!.spentMicros - Math.max(...stopped.budget!.entries.map((e) => e.micros))).toBeLessThan(limit);
      expect(stopped.tasks.some((t) => t.state === "held" && t.log.at(-1)?.message === "The job reached its spending limit")).toBe(true);
    });

    // From the independent audit of Phase 7.5 (A17): a job with no budget on record was never "spent", so it ran with no limit.
    it("gives no work to a job with no budget on record, restarts none, and holds what is handed in", async () => {
      await approveNotes();
      const { _id } = await drafts.startJob(entry, reviewer, start());
      const run = drafts.newRunId();
      const work = await drafts.takeWork(run);
      if (work.work !== "draft") throw new Error(work.work);
      const before = await collection("courseitems").countDocuments({});
      // As a job made before limits were kept would be stored.
      await collection("coursedraftjobs").updateOne({ _id } as never, { $unset: { budget: "" } });
      // The step already under way is recorded, and nothing more is handed out or sent on.
      const outcome = await handIn(run, work, good() as never);
      expect(outcome).toMatchObject({ result: "held" });
      const stopped = await job(_id);
      expect(stopped.tasks.every((t) => t.state === "held" && t.lease === null)).toBe(true);
      expect(stopped.tasks[0].log.at(-1)?.message).toBe("The job has no spending limit on record, so it can take no more work");
      expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
      await expect(drafts.retryTask(KEY, _id, "1")).rejects.toThrow("no spending limit on record");
      // Nothing reached a reviewer.
      expect(await collection("courseitems").countDocuments({})).toBe(before);
    });

    it("prices a paid job at the owner's prices, by the tokens a run reports or else by size", async () => {
      await approveNotes();
      const started = await drafts.startJob(entry, reviewer, start({ budgetMicros: 99_000_000 }));
      // Asking for more than the owner allows gets the owner's limit.
      expect(started.budget).toMatchObject({ limitMicros: 2_000_000, inMicrosPerMTok: 3_000_000, outMicrosPerMTok: 15_000_000, madeUp: false });
      const [a, b] = [drafts.newRunId(), drafts.newRunId()];
      const work = await drafts.takeWork(a);
      if (work.work !== "draft") throw new Error(work.work);
      await drafts.handInDraft({ run: a, jobId: work.jobId, taskId: work.taskId, body: good() as never, note: "n", source: "s", usage: { inputTokens: 6000, outputTokens: 900 } });
      const check = await drafts.takeWork(b);
      if (check.work !== "check") throw new Error(check.work);
      const solved = recordings["signed-area"].solved;
      await drafts.handInSolution({ run: b, jobId: check.jobId, taskId: check.taskId, mistakes: [], concerns: [], ...solved });
      const done = await job(started._id);
      expect(done.budget!.entries).toMatchObject([
        { step: 1, work: "draft", run: a, taskId: "1", inputTokens: 6000, outputTokens: 900, micros: 18_000 + 13_500, reported: true },
        { step: 2, work: "check", run: b, taskId: "1", reported: false },
      ]);
      expect(done.budget!.entries[1].micros).toBeGreaterThan(0);
      expect(reconcile(done)).toMatchObject({ matches: true, estimated: 1, over: false });
      expect(done.tasks[0].state).toBe("done");
    });

    it("stops a paid job on reported usage too, and tells the run to stop", async () => {
      await approveNotes();
      const started = await drafts.startJob(entry, reviewer, start({ budgetMicros: 30_000 }));
      const run = drafts.newRunId();
      const work = await drafts.takeWork(run);
      if (work.work !== "draft") throw new Error(work.work);
      const outcome = await drafts.handInDraft({ run, jobId: work.jobId, taskId: work.taskId, body: good() as never, note: "n", source: "s", usage: { inputTokens: 6000, outputTokens: 900 } });
      expect(outcome).toMatchObject({ result: "held", message: expect.stringContaining("spending limit") });
      expect(outcome.message).toContain("Stop here");
      const stopped = await job(started._id);
      expect(stopped).toMatchObject({ status: "finished", tasks: [{ state: "held" }] });
      expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
    });

    // From the second independent review of Phase 7.5. The "runs" here are this test: no AI is called and nothing is spent.
    describe("a stored budget that isn't whole", () => {
      const THREE = ["signed-area", "reading-graphs", "gradient-acceleration"];
      const damaged: [string, (b: Record<string, unknown>) => unknown][] = [
        ["empty", () => ({})],
        ["only what was spent", () => ({ spentMicros: 5 })],
        ["only a limit", () => ({ limitMicros: 5 })],
        ["no prices", ({ inMicrosPerMTok: _i, outMicrosPerMTok: _o, ...b }) => b],
        ["a limit that is not a number", (b) => ({ ...b, limitMicros: "2000000" })],
        ["a negative limit", (b) => ({ ...b, limitMicros: -1 })],
        ["spending below nought", (b) => ({ ...b, spentMicros: -1_000_000 })],
        ["a price of nought", (b) => ({ ...b, outMicrosPerMTok: 0 })],
        ["no list of steps", ({ entries: _e, ...b }) => b],
        ["spending that its steps don't add up to", (b) => ({ ...b, spentMicros: 0, entries: [{ step: 1, at: new Date(), run: "r", taskId: "1", work: "draft", inputTokens: 1, outputTokens: 1, micros: 50, reported: true }] })],
        ["made-up prices on a paid job", (b) => ({ ...b, madeUp: true })],
        ["text", () => "limit=2.00"],
      ];

      it.each(damaged)("%s: hands out nothing, restarts nothing, charges nothing, and holds what is handed in", async (_name, damage) => {
        await approveNotes();
        const { _id, budget } = await drafts.startJob(entry, reviewer, start({ skills: THREE }));
        const run = drafts.newRunId();
        const work = await drafts.takeWork(run);
        if (work.work !== "draft") throw new Error(work.work);
        const stored = damage({ ...budget });
        await collection("coursedraftjobs").updateOne({ _id } as never, { $set: { budget: stored } });

        const outcome = await handIn(run, work, good() as never);
        expect(outcome).toMatchObject({ result: "held", message: expect.stringContaining("Stop here") });
        const stopped = await job(_id);
        // Not a micro was added to a record that can't be trusted, and nothing was "fixed" behind anyone's back.
        expect(stopped.budget).toEqual(stored);
        expect(stopped.tasks.every((t) => t.state === "held" && t.lease == null)).toBe(true);
        expect(stopped.tasks[0].log.at(-1)?.message).toBe("The job’s spending record is incomplete or damaged, so it can take no more work");
        expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
        await expect(drafts.retryTask(KEY, _id, "1")).rejects.toThrow("incomplete or damaged");
        expect(await collection("courseitems").countDocuments({ kind: "question" })).toBe(0);
      });

      // Found by the second review's critical read: such a job used to stay "running" for ever and block the next one.
      it.each([["damaged", { $set: { budget: { limitMicros: 5 } } }, "incomplete or damaged"], ["missing", { $unset: { budget: "" } }, "no spending limit on record"]] as const)(
        "a job whose budget is %s is handed to a person the next time work is asked for, and no longer blocks a new job",
        async (_name, change, reason) => {
          await approveNotes();
          const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE }));
          const run = drafts.newRunId();
          const work = await drafts.takeWork(run);
          if (work.work !== "draft") throw new Error(work.work);
          await collection("coursedraftjobs").updateOne({ _id } as never, change as never);
          const stored = (await job(_id)).budget;

          expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
          const stopped = await job(_id);
          expect(stopped.status).toBe("finished");
          expect(stopped.budget).toEqual(stored);
          expect(stopped.tasks.every((t) => t.state === "held" && t.lease == null)).toBe(true);
          expect(stopped.tasks[0].log.at(-1)?.message).toContain(reason);
          // The run that was out is told its work was not saved.
          await expect(handIn(run, work, good() as never)).rejects.toThrow("isn’t yours any more");
          expect(await collection("courseitems").countDocuments({ kind: "question" })).toBe(0);
          await expect(drafts.startJob(entry, reviewer, start())).resolves.toMatchObject({ status: "running" });
        },
      );

      it("starts no job on prices that aren't usable", async () => {
        await approveNotes();
        const budget = await import("../budget");
        const spy = vi.spyOn(budget, "parseBudget").mockReturnValue({ limitMicros: 2_000_000, inMicrosPerMTok: Number.NaN, outMicrosPerMTok: 15_000_000 });
        await expect(drafts.startJob(entry, reviewer, start())).rejects.toThrow("aren’t usable");
        spy.mockRestore();
        expect(await drafts.listJobs(KEY)).toEqual([]);
      });
    });

    describe("several runs at once", () => {
      const THREE = ["signed-area", "reading-graphs", "gradient-acceleration"];
      // What the site sets aside for one step at these prices: 20,000 tokens in and 4,000 out.
      const ONE = 120_000;
      const FULL = { inputTokens: 20_000, outputTokens: 4_000 };
      const drafting = (j: DraftJob) => j.tasks.filter((t) => t.lease);

      it("hands out only as much work as the limit has room for, and says why it stops", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: ONE + ONE / 2 }));
        const [a, b, c] = [drafts.newRunId(), drafts.newRunId(), drafts.newRunId()];
        expect((await drafts.takeWork(a)).work).toBe("draft");
        expect((await drafts.takeWork(b)).work).toBe("draft");
        // Two steps are out, set aside at 120,000 each, against a limit of 180,000: there is no room for a third.
        expect(await drafts.takeWork(c)).toEqual({ work: "none", message: expect.stringContaining("set aside for work other runs are holding") });
        expect(drafting(await job(_id)).map((t) => t.lease!.reserveMicros)).toEqual([ONE, ONE]);
        // A run asking again for what it holds gets no second share either, and keeps what it has.
        expect((await drafts.takeWork(a)).work).toBe("none");
        expect(drafting(await job(_id))).toHaveLength(2);
        expect((await job(_id)).budget!.spentMicros).toBe(0);
      });

      // The three below were found by the second review's critical read.
      it("counts the first attempt when a run asks again for a task it still holds, so asking again is never free", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ budgetMicros: 3 * ONE }));
        const run = drafts.newRunId();
        expect((await drafts.takeWork(run)).work).toBe("draft");
        expect((await drafts.takeWork(run)).work).toBe("draft");
        const again = await job(_id);
        expect(again.budget).toMatchObject({ spentMicros: ONE, entries: [], lapsed: [{ run, taskId: "1", micros: ONE, why: "retaken" }] });
        expect(again.tasks[0].lease).toMatchObject({ run, reserveMicros: ONE });
        // It cannot go on for ever: the third time takes the job to its limit, and a person takes over.
        expect((await drafts.takeWork(run)).work).toBe("draft");
        expect(await drafts.takeWork(run)).toMatchObject({ work: "none" });
        const stopped = await job(_id);
        expect(stopped.status).toBe("finished");
        expect(stopped.budget!.spentMicros).toBe(3 * ONE);
        expect(reconcile(stopped)).toMatchObject({ matches: true, assumed: 3 });
      });

      it("counts a checking step whose answer can't be marked, and puts the task back", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start());
        const [a, b] = [drafts.newRunId(), drafts.newRunId()];
        const work = await drafts.takeWork(a);
        if (work.work !== "draft") throw new Error(work.work);
        await drafts.handInDraft({ run: a, jobId: _id, taskId: work.taskId, body: good() as never, note: "n", source: "s", usage: { inputTokens: 6000, outputTokens: 900 } });
        const check = await drafts.takeWork(b);
        if (check.work !== "check") throw new Error(check.work);
        const before = await job(_id);
        const unmarkable = { run: b, jobId: _id, taskId: check.taskId, mistakes: [], concerns: [], working: "w", answer: {}, usage: { inputTokens: 1000, outputTokens: 100 } };
        await expect(drafts.handInSolution(unmarkable as never)).rejects.toThrow("The step was counted and the task put back");
        const after = await job(_id);
        expect(after.steps).toBe(before.steps + 1);
        expect(after.budget!.spentMicros).toBe(before.budget!.spentMicros + 4_500);
        expect(after.tasks[0]).toMatchObject({ state: "check", lease: null, tries: before.tasks[0].tries });
        // The same answer again is refused: the task has to be taken again, which is counted too.
        await expect(drafts.handInSolution(unmarkable as never)).rejects.toThrow("isn’t yours any more");
        expect((await job(_id)).budget!.spentMicros).toBe(after.budget!.spentMicros);
        expect(reconcile(after)).toMatchObject({ matches: true });
      });

      it("ends the job when two steps that never came back take it past its limit, where each used to wait on the other", async () => {
        await approveNotes();
        // Room for each alone (120,000 of 200,000), not for both.
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: 200_000 }));
        const t0 = new Date("2026-12-22T10:00:00Z");
        expect((await drafts.takeWork(drafts.newRunId(), { now: t0 })).work).toBe("draft");
        expect((await drafts.takeWork(drafts.newRunId(), { now: t0 })).work).toBe("draft");
        expect(await drafts.takeWork(drafts.newRunId(), { now: new Date(t0.getTime() + 31 * 60_000) })).toMatchObject({ work: "none" });
        const stopped = await job(_id);
        expect(stopped.status).toBe("finished");
        expect(stopped.budget).toMatchObject({ spentMicros: 2 * ONE, lapsed: [{ why: "expired" }, { why: "expired" }] });
        expect(stopped.tasks.every((t) => t.state === "held" && t.lease === null)).toBe(true);
        await expect(drafts.startJob(entry, reviewer, start())).resolves.toMatchObject({ status: "running" });
      });

      it("gives the same answer when they all ask at the same moment", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: ONE + ONE / 2 }));
        const runs = [drafts.newRunId(), drafts.newRunId(), drafts.newRunId()];
        const answers = await Promise.allSettled(runs.map((run) => drafts.takeWork(run)));
        const got = answers.filter((x) => x.status === "fulfilled" && x.value.work === "draft");
        const leases = drafting(await job(_id));
        expect(leases).toHaveLength(2);
        expect(got).toHaveLength(2);
        expect(new Set(leases.map((t) => t.lease!.run)).size).toBe(2);
        // Each hands in a full step. The job ends past its limit by less than one step, never by two.
        const held = await job(_id);
        for (const t of leases) {
          await drafts.handInDraft({ run: t.lease!.run, jobId: _id, taskId: t.id, body: good() as never, note: "n", source: "s", usage: FULL }).catch(() => null);
        }
        const after = await job(_id);
        expect(held.budget!.limitMicros).toBe(180_000);
        expect(after.budget!.spentMicros).toBeLessThan(after.budget!.limitMicros + ONE);
        expect(after.budget!.spentMicros).toBeLessThanOrEqual(2 * ONE);
        expect(reconcile(after)).toMatchObject({ matches: true });
        expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
      });

      it("counts one hand-in once, sent twice or twice at once", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start());
        const run = drafts.newRunId();
        const work = await drafts.takeWork(run);
        if (work.work !== "draft") throw new Error(work.work);
        const send = () => drafts.handInDraft({ run, jobId: work.jobId, taskId: work.taskId, body: good() as never, note: "n", source: "s", usage: { inputTokens: 6000, outputTokens: 900 } });
        const both = await Promise.allSettled([send(), send()]);
        expect(both.filter((x) => x.status === "fulfilled")).toHaveLength(1);
        await expect(send()).rejects.toThrow("isn’t yours any more");
        const after = await job(_id);
        expect(after.steps).toBe(1);
        expect(after.budget).toMatchObject({ spentMicros: 31_500, entries: [{ step: 1, micros: 31_500 }] });
        expect(reconcile(after)).toMatchObject({ matches: true });
      });

      it("counts a step whose run never came back, at what was set aside, when another run takes it", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start());
        const [a, b] = [drafts.newRunId(), drafts.newRunId()];
        const t0 = new Date("2026-12-22T10:00:00Z");
        const first = await drafts.takeWork(a, { now: t0 });
        if (first.work !== "draft") throw new Error(first.work);
        // Still held: nobody else may take it, and nothing is counted yet.
        expect((await drafts.takeWork(b, { now: new Date(t0.getTime() + 29 * 60_000) })).work).toBe("none");
        expect((await job(_id)).budget!.spentMicros).toBe(0);
        const later = new Date(t0.getTime() + 31 * 60_000);
        const second = await drafts.takeWork(b, { now: later });
        expect(second.work).toBe("draft");
        const taken = await job(_id);
        expect(taken.budget).toMatchObject({ spentMicros: ONE, entries: [], lapsed: [{ run: a, taskId: "1", work: "draft", micros: ONE, why: "expired" }] });
        expect(taken.tasks[0].lease).toMatchObject({ run: b, reserveMicros: ONE });
        // The first run turns up after all. Its work is refused, and is already counted.
        await expect(handIn(a, first, good() as never)).rejects.toThrow("isn’t yours any more");
        await drafts.handInDraft({ run: b, jobId: _id, taskId: "1", body: good() as never, note: "n", source: "s", usage: { inputTokens: 6000, outputTokens: 900 } });
        const after = await job(_id);
        expect(after.budget!.spentMicros).toBe(ONE + 31_500);
        expect(reconcile(after)).toMatchObject({ matches: true, assumed: 1, entries: 1 });
        const { costLine } = await import("../budget");
        expect(costLine(after)).toContain("1 step was never handed in and counted at the amount set aside");
      });

      it("stops the job when a step that never came back takes it to its limit", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: 100_000 }));
        const t0 = new Date("2026-12-22T10:00:00Z");
        expect((await drafts.takeWork(drafts.newRunId(), { now: t0 })).work).toBe("draft");
        expect(await drafts.takeWork(drafts.newRunId(), { now: new Date(t0.getTime() + 31 * 60_000) })).toMatchObject({ work: "none" });
        const stopped = await job(_id);
        expect(stopped.status).toBe("finished");
        expect(stopped.budget).toMatchObject({ spentMicros: ONE, lapsed: [{ why: "expired" }] });
        expect(stopped.tasks.every((t) => t.state === "held" && t.lease === null && t.log.at(-1)?.message === "The job reached its spending limit")).toBe(true);
        await expect(drafts.retryTask(KEY, _id, "1")).rejects.toThrow("spending limit");
      });

      it("counts work other runs still hold when one step ends the job, and refuses their late hand-ins", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: 300_000 }));
        const [a, b] = [drafts.newRunId(), drafts.newRunId()];
        const mine = await drafts.takeWork(a);
        const theirs = await drafts.takeWork(b);
        if (mine.work !== "draft" || theirs.work !== "draft") throw new Error("no work");
        // One step that reports far more than was set aside for it. Only the provider could have stopped that.
        const outcome = await drafts.handInDraft({ run: a, jobId: _id, taskId: mine.taskId, body: good() as never, note: "n", source: "s", usage: { inputTokens: 100_000, outputTokens: 20_000 } });
        expect(outcome).toMatchObject({ result: "held", message: expect.stringContaining("spending limit") });
        const stopped = await job(_id);
        expect(stopped.budget).toMatchObject({ spentMicros: 600_000 + ONE, entries: [{ micros: 600_000 }], lapsed: [{ run: b, taskId: theirs.taskId, micros: ONE, why: "stopped" }] });
        expect(stopped.tasks.every((t) => t.state === "held" && t.lease === null)).toBe(true);
        await expect(handIn(b, theirs, good() as never)).rejects.toThrow("isn’t yours any more");
        expect((await job(_id)).budget!.spentMicros).toBe(600_000 + ONE);
        expect(reconcile(await job(_id))).toMatchObject({ matches: true, over: true, assumed: 1 });
      });

      it("counts work a run still holds when a person stops the job", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE }));
        const run = drafts.newRunId();
        const work = await drafts.takeWork(run);
        if (work.work !== "draft") throw new Error(work.work);
        await drafts.cancelJob(KEY, _id);
        const stopped = await job(_id);
        expect(stopped.budget).toMatchObject({ spentMicros: ONE, lapsed: [{ run, why: "cancelled", micros: ONE }] });
        expect(stopped.tasks.every((t) => t.state === "cancelled" && t.lease === null)).toBe(true);
        await expect(handIn(run, work, good() as never)).rejects.toThrow("isn’t yours any more");
        expect(reconcile(stopped)).toMatchObject({ matches: true, assumed: 1 });
      });

      it("follows the owner's limit down when it is lowered after a job began, and never up", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: 500_000 }));
        const run = drafts.newRunId();
        const work = await drafts.takeWork(run);
        if (work.work !== "draft") throw new Error(work.work);
        await drafts.handInDraft({ run, jobId: _id, taskId: work.taskId, body: good() as never, note: "n", source: "s", usage: { inputTokens: 6000, outputTokens: 900 } });
        // A higher limit from the owner does not raise this job's.
        vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=40.00,in=3.00,out=15.00");
        expect((await job(_id)).budget!.limitMicros).toBe(500_000);
        // A lower one closes it at once: 31,500 is already past 3 cents.
        vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=0.03,in=3.00,out=15.00");
        expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
        expect((await job(_id)).tasks.filter((t) => t.lease)).toHaveLength(0);
        await expect(drafts.retryTask(KEY, _id, "2")).rejects.toThrow("spending limit");
      });

      it("counts a lease from before amounts were kept at today's amount", async () => {
        await approveNotes();
        const { _id } = await drafts.startJob(entry, reviewer, start({ skills: THREE, budgetMicros: ONE + ONE / 2 }));
        const [a, b, c] = [drafts.newRunId(), drafts.newRunId(), drafts.newRunId()];
        await drafts.takeWork(a);
        await drafts.takeWork(b);
        await collection("coursedraftjobs").updateOne({ _id } as never, { $unset: { "tasks.0.lease.reserveMicros": "", "tasks.1.lease.reserveMicros": "" } });
        expect(await drafts.takeWork(c)).toMatchObject({ work: "none", message: expect.stringContaining("set aside") });
      });
    });

    it("refuses usage that isn't two whole, sensible numbers", async () => {
      const base = { run: "r", jobId: "j", taskId: "1", body: {}, note: "n", source: "s" };
      expect(drafts.draftSchema.safeParse(base).success).toBe(true);
      expect(drafts.draftSchema.safeParse({ ...base, usage: { inputTokens: 10, outputTokens: 5 } }).success).toBe(true);
      for (const usage of [{ inputTokens: -1, outputTokens: 5 }, { inputTokens: 1.5, outputTokens: 5 }, { inputTokens: 10 }, { inputTokens: 10, outputTokens: 5, costMicros: 0 }, { inputTokens: 9_000_000, outputTokens: 5 }, "free"]) {
        expect(drafts.draftSchema.safeParse({ ...base, usage }).success, JSON.stringify(usage)).toBe(false);
      }
    });
  });
});
