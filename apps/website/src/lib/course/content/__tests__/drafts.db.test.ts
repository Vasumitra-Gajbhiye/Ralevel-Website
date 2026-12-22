// Needs a disposable database:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/content/__tests__/drafts
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../../practice/__tests__/db-helpers";
import { findEntry } from "../../registry";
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
});
