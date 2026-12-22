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
    // The code has two revisions of this section. The newest was approved, and the draft comes after it.
    expect(item.review).toEqual({ revision: 3, status: "waiting" });
    expect(item.approvals.map((a) => a.revision)).toEqual([2]);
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
      expect(await drafts.takeWork(drafts.newRunId())).toMatchObject({ work: "none" });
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
