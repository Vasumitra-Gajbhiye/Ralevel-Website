import "server-only";

// Bounded AI drafting. A person starts a job for one section and says what it
// is for. One run writes a draft, our own checks look at it, and a different
// run solves it without seeing the answer. Only then does it join the review
// queue. Nothing here can approve, hide or publish: the drafter has no
// permission to, and `workflow` refuses it as well.

import connectDB from "@/lib/mongodb";
import CourseDraftJob from "@/models/courseDraftJob";
import FlashcardAgentControl from "@/models/flashcardAgentControl";
import { randomInt } from "node:crypto";
import { z } from "zod";
import type { CourseKey } from "../ids";
import { grade } from "../practice/grade";
import { UNITS, type UnitId } from "../practice/units";
import { courseSettings } from "../settings";
import type { Question } from "../questions/types";
import type { CourseEntry } from "../registry";
import { charge, DAY_MS, isClosed, isSpent, lapse, newBudget, parseBudget, parseDayLimit, PRACTICE_RATES, readBudget, reserveOf, spentSince, tokensOf, validRates, type Budget, type LapsedEntry, type Rates, type Usage } from "./budget";
import { problems } from "./checks";
import { MAX_QUESTIONS, MAX_TRIES, MAX_WAITING, STEPS_PER_TASK, type DraftControl, type DraftJob, type DraftTask } from "./draft-types";
import { ContentError } from "./errors";
import { RECORDED } from "./recordings";
import { bodySchema, shapeProblems } from "./schema";
import { checkBody, checkContext, glossarySlugs, staffCourse } from "./staff";
import { plannedCourse, changeItem, getItem, listItems, type ItemRef } from "./store";
import { liveRevision, isHidden, revisionOf, type BlindSolution, type Body, type Item, type QuestionBody, type SectionBody } from "./types";
import { submit, type Actor } from "./workflow";

export const DRAFTER: Readonly<Actor> = Object.freeze({ userId: "agent:duet", name: "Claude Duet", canReview: false, origin: "ai" });
const REHEARSER: Readonly<Actor> = Object.freeze({ ...DRAFTER, userId: "agent:rehearsal", name: "Practice run" });

const LEASE_MINUTES = 30;
const CONTROL = "courses";
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const random = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const newRunId = () => `run_${random(12)}`;
const isRunId = (value: string) => /^run_[a-z0-9]{12}$/.test(value);

/* --------------------------------- Control -------------------------------- */

export async function draftControl(): Promise<DraftControl> {
  await connectDB();
  const row = await FlashcardAgentControl.findById(CONTROL, { _id: 0 }).lean<DraftControl | null>();
  return { paused: row?.paused ?? false, pausedBy: row?.pausedBy ?? "", reason: row?.reason ?? "" };
}

export async function pauseDrafts(paused: boolean, by: string, reason = "") {
  await connectDB();
  await FlashcardAgentControl.updateOne(
    { _id: CONTROL },
    { $set: { paused, pausedAt: paused ? new Date() : null, pausedBy: paused ? by : "", reason: paused ? reason : "" } },
    { upsert: true },
  );
}

async function refuseWhilePaused() {
  const { paused, reason } = await draftControl();
  if (paused) throw new ContentError(409, `Drafting is paused${reason ? `: ${reason}` : ""}. Nothing was saved. Stop here.`);
}

/* --------------------------------- Spending -------------------------------- */

/**
 * The owner's limit and prices for paid drafting, or null. While it is null no
 * paid job can start and no paid work is handed out: only practice runs, which
 * use no AI, still work. See ./budget for how it is written.
 */
export const paidRates = (): Rates | null => parseBudget(process.env.COURSE_DRAFT_BUDGET);

/** The most all paid jobs together may cost in any 24 hours, or null while paid drafting is off. */
export const paidDayLimit = (): number | null => parseDayLimit(process.env.COURSE_DRAFT_BUDGET);

const OFF = "Paid drafting is switched off: no spending limit has been set. Only a practice run can start.";
const OFF_HELD = "Paid drafting was switched off, so the job can take no more work";
const DAY_FULL = "Paid drafting has reached its limit for 24 hours across all jobs.";
const SPENT = "The job reached its spending limit";
const NO_LIMIT = "The job has no spending limit on record, so it can take no more work";
const DAMAGED = "The job’s spending record is incomplete or damaged, so it can take no more work";

/**
 * The job's budget, if it can be counted against: every part there and
 * adding up (see `readBudget`), and of the same kind as the job. A paid job
 * carrying made-up prices, or a practice run carrying real ones, is damaged.
 * Read afresh from what is stored every time work is started, restarted,
 * handed out or charged.
 */
const usable = (job: Pick<DraftJob, "budget" | "rehearsal">): Budget | null => {
  const budget = readBudget(job.budget);
  return budget && budget.madeUp === !!job.rehearsal ? budget : null;
};

/**
 * The owner's present limit for a paid job, which a job's own limit never
 * exceeds even if the owner lowered it after the job began. Nought when paid
 * drafting has been switched off, which closes every paid job. A practice run
 * has no owner's limit.
 */
const capOf = (job: Pick<DraftJob, "rehearsal">): number | null => (job.rehearsal ? null : (paidRates()?.limitMicros ?? 0));

/** What was set aside for the step a run holds. */
const reserveOfLease = (lease: NonNullable<DraftTask["lease"]>, budget: Budget) =>
  typeof lease.reserveMicros === "number" && Number.isSafeInteger(lease.reserveMicros) && lease.reserveMicros > 0 ? lease.reserveMicros : reserveOf(budget);

/** Everything set aside for work that is out with a run, other than one task's own. A lease that has run out still counts until the task is taken again: its run may yet hand in. */
const reserved = (job: DraftJob, budget: Budget, except?: string) =>
  job.tasks.reduce((sum, t) => (t.lease && !settled(t) && t.id !== except ? sum + reserveOfLease(t.lease, budget) : sum), 0);

/** Counts what was set aside for a task whose run will never hand it in. */
const lapseTask = (budget: Budget, task: DraftTask, now: Date, why: LapsedEntry["why"]): Budget =>
  task.lease ? lapse(budget, { at: now, run: task.lease.run, taskId: task.id, work: task.state === "check" ? "check" : "draft", micros: reserveOfLease(task.lease, budget), why }) : budget;

/**
 * Holds everything unfinished for a person. Work still out with a run is
 * counted at what was set aside for it, because that run's hand-in will now
 * be refused and what it spent would otherwise appear nowhere.
 */
function holdAll(job: DraftJob, budget: Budget | null, now: Date, message: string, skip?: string): DraftJob {
  let counted = budget;
  const tasks = job.tasks.map((task) => {
    if (settled(task)) return task;
    if (counted && task.lease && task.id !== skip) counted = lapseTask(counted, task, now, "stopped");
    return { ...task, state: "held" as const, lease: null, log: [...task.log, { at: now, message }] };
  });
  return { ...job, ...(counted && { budget: counted }), tasks };
}

/**
 * What every paid job but one has counted in the last 24 hours, with what is
 * set aside for work still out. One job's limit says nothing about the next
 * job's, so without this a day's spending had no limit at all.
 */
async function paidElsewhere(now: Date, except?: string): Promise<number> {
  const since = new Date(now.getTime() - DAY_MS);
  const jobs = await CourseDraftJob.find({ rehearsal: false, ...(except && { _id: { $ne: except } }), $or: [{ status: "running" }, { at: { $gte: since } }, { endedAt: { $gte: since } }] }).lean<DraftJob[]>();
  return jobs.reduce((sum, job) => {
    const budget = usable(job);
    return sum + spentSince(job.budget, since) + (budget && job.status === "running" ? reserved(job, budget) : 0);
  }, 0);
}

/** A paid job cannot go on once paid drafting is switched off. It is handed to a person, so it doesn't stay "running" and block the next job. */
async function holdPaidJobs(now: Date) {
  const running = await CourseDraftJob.find({ status: "running", rehearsal: false }).select("_id").lean<{ _id: string }[]>();
  for (const { _id } of running) {
    await changeJob(_id, (current) => (current.status === "running" && !current.rehearsal ? holdAll(current, usable(current), now, OFF_HELD) : current));
  }
}

/* ---------------------------------- Jobs ---------------------------------- */

export async function listJobs(course: string, limit = 20): Promise<DraftJob[]> {
  await connectDB();
  return CourseDraftJob.find({ course }).sort({ at: -1 }).limit(limit).lean<DraftJob[]>();
}

const settled = (task: DraftTask) => task.state !== "draft" && task.state !== "check";

/** Saves a change to a job, unless nothing changed, trying again when another run got there first. */
async function changeJob(id: string, change: (job: DraftJob) => DraftJob): Promise<DraftJob> {
  await connectDB();
  for (let attempt = 0; attempt < 5; attempt++) {
    const job = await CourseDraftJob.findById(id).lean<DraftJob | null>();
    if (!job) throw new ContentError(404, "That job doesn’t exist.");
    const copy = structuredClone(job);
    const next = change(copy);
    if (next === copy) return job;
    if (next.status === "running" && next.tasks.every(settled)) Object.assign(next, { status: "finished", endedAt: new Date() });
    const { matchedCount } = await CourseDraftJob.replaceOne({ _id: id, version: job.version }, { ...next, version: job.version + 1 });
    if (matchedCount) return next;
  }
  throw new ContentError(409, "This job is busy. Try again.");
}

async function refuseWhileBusy(course: string, except?: string) {
  if (await CourseDraftJob.exists({ course, status: "running", ...(except && { _id: { $ne: except } }) })) {
    throw new ContentError(409, "Another job is still running. Let it finish or stop it first.");
  }
}

function refuseBacklog(items: Item[]) {
  const waiting = items.filter((i) => i.review?.status === "waiting" && revisionOf(i, i.review.revision)?.origin === "ai").length;
  if (waiting >= MAX_WAITING) throw new ContentError(409, `${waiting} AI drafts are already waiting for a reviewer. Check those first.`);
}

const words = (max: number) => z.string().trim().max(max);
export const startSchema = z
  .object({
    course: z.string().max(100),
    topicId: z.string().max(16),
    section: z.string().max(64),
    kind: z.enum(["questions", "notes"]),
    /** One question each. */
    skills: z.array(z.string().max(64)).max(MAX_QUESTIONS).default([]),
    brief: z
      .object({
        task: words(500).min(1, "Say what students should be able to do"),
        mistake: words(500).min(1, "Say which mistake to teach against"),
        source: words(300).min(1, "Say which source it may use"),
      })
      .strict(),
    rehearsal: z.boolean().default(false),
    /** A lower spending limit for this job, in millionths of a dollar. Never raises the owner's. */
    budgetMicros: z.number().int().min(1).max(50_000_000).optional(),
  })
  .strict();

export async function startJob(entry: CourseEntry, actor: Actor, input: z.infer<typeof startSchema>, now = new Date()): Promise<DraftJob> {
  if (!actor.canReview) throw new ContentError(403, "Only a reviewer can start AI drafts.");
  const course = entry.edition.key as CourseKey;
  const { topicId, section, kind, brief, rehearsal } = input;
  const rates = rehearsal ? PRACTICE_RATES : paidRates();
  if (!rates) throw new ContentError(409, `${OFF} Nothing was saved.`);
  const budget = validRates(rates) ? readBudget(newBudget(rates, { limitMicros: input.budgetMicros, madeUp: rehearsal })) : null;
  if (!budget) throw new ContentError(409, "The spending limit or prices aren’t usable, so no job was started. Nothing was saved.");
  const items = await listItems(course);
  const planned = plannedCourse(entry, items);
  const plan = planned.associations.lessons.find((l) => l.topicId === topicId)?.sections.find((s) => s.id === section);
  const bank = planned.banks.find((b) => b.topicId === topicId);
  if (!plan || !bank) throw new ContentError(400, "Choose a lesson section.");
  await refuseWhilePaused();

  const notes = items.find((i) => i.kind === "section" && i.topicId === topicId && i.ref === section)!;
  if (kind === "questions" && (!liveRevision(notes) || isHidden(notes))) {
    throw new ContentError(409, `Approve the “${plan.title}” notes first. Questions are drafted from notes a person has checked.`);
  }
  if (kind === "notes" && (notes.draft || notes.review?.status === "waiting")) {
    throw new ContentError(409, "These notes already have a version waiting. Decide on that one first.");
  }
  if (kind === "notes" && notes.review?.status === "sent_back") {
    throw new ContentError(409, "A reviewer asked for changes to these notes. Fix those first.");
  }
  refuseBacklog(items);
  await connectDB();
  await refuseWhileBusy(course);
  if (!rehearsal && (await paidElsewhere(now)) >= (paidDayLimit() ?? 0)) {
    throw new ContentError(409, `${DAY_FULL} No job was started. Nothing was saved.`);
  }

  const recorded = RECORDED[kind];
  if (rehearsal && (topicId !== courseSettings.model.topicId || recorded.section !== section || input.skills.some((s) => !recorded.skills.includes(s)))) {
    throw new ContentError(400, "There’s no recording for that section.");
  }
  const skills = kind === "notes" ? [undefined] : input.skills;
  if (!skills.length) throw new ContentError(400, "Choose at least one skill.");
  if (skills.some((s) => s && !bank.skills.some((k) => k.id === s && k.section === section))) {
    throw new ContentError(400, "Choose skills from this section.");
  }
  const job: DraftJob = {
    _id: `job_${random(10)}`,
    course,
    version: 1,
    topicId,
    section,
    kind,
    brief,
    rehearsal,
    status: "running",
    steps: 0,
    maxSteps: skills.length * STEPS_PER_TASK,
    budget,
    tasks: skills.map((skill, i) => ({
      id: String(i + 1),
      // Says nothing about the question, so nothing about the answer.
      ref: skill ? `q${topicId.replace(/\./g, "")}-${random(6)}` : section,
      ...(skill && { skill }),
      state: "draft",
      tries: 0,
      lease: null,
      feedback: [],
      log: [],
    })),
    by: { userId: actor.userId, name: actor.name },
    at: now,
    endedAt: null,
  };
  await CourseDraftJob.create(job);
  try {
    // Two people may have pressed Start at once.
    await refuseWhileBusy(course, job._id);
  } catch (error) {
    await CourseDraftJob.deleteOne({ _id: job._id });
    throw error;
  }
  return job;
}

export const cancelJob = (course: string, id: string, now = new Date()) =>
  changeJob(id, (job) => {
    if (job.course !== course) throw new ContentError(404, "That job doesn’t exist.");
    if (job.status !== "running") throw new ContentError(409, "This job has already ended.");
    // Work a run still holds is counted at what was set aside: its hand-in will be refused from here on.
    let budget = usable(job);
    for (const task of job.tasks) if (budget && task.lease && !settled(task)) budget = lapseTask(budget, task, now, "cancelled");
    return {
      ...job,
      ...(budget && { budget }),
      status: "cancelled",
      endedAt: now,
      tasks: job.tasks.map((task) => (settled(task) ? task : { ...task, state: "cancelled", lease: null })),
    };
  });

/** Gives one failed draft a fresh start, with the reasons it failed. */
export async function retryTask(course: CourseKey, id: string, taskId: string, now = new Date()) {
  await refuseWhilePaused();
  await refuseWhileBusy(course, id);
  refuseBacklog(await listItems(course));
  return changeJob(id, (job) => {
    if (job.course !== course) throw new ContentError(404, "That job doesn’t exist.");
    if (!job.rehearsal && !paidRates()) throw new ContentError(409, `${OFF} Nothing was changed.`);
    // Trying again spends from the same limit. It is never topped up.
    if (!job.budget) throw new ContentError(409, "This job has no spending limit on record, so it can’t be restarted. Start a new one, or write it yourself.");
    const budget = usable(job);
    if (!budget) throw new ContentError(409, "This job’s spending record is incomplete or damaged, so it can’t be restarted. Start a new one, or write it yourself.");
    if (isClosed(budget, reserved(job, budget), capOf(job))) throw new ContentError(409, "This job has reached its spending limit. Start a new one, or write it yourself.");
    return {
      ...job,
      status: "running",
      endedAt: null,
      maxSteps: job.steps + STEPS_PER_TASK,
      tasks: job.tasks.map((task) => {
        if (task.id !== taskId) return task;
        if (task.state !== "held") throw new ContentError(409, "Only a draft marked “Needs a person” can be tried again.");
        return { ...task, state: "draft", tries: 0, lease: null, log: [...task.log, { at: now, message: "Started again by a person" }] };
      }),
    };
  });
}

/* ------------------------------- Taking work ------------------------------ */

const free = (task: DraftTask, run: string, now: Date) => !task.lease || task.lease.run === run || new Date(task.lease.until) <= now;

/** Whether a run may take this task. The run that wrote a draft may never check it. */
export const mayTake = (task: DraftTask, run: string, now: Date) =>
  (task.state === "draft" || (task.state === "check" && task.writer !== run)) && free(task, run, now);

export type Work =
  | { work: "draft"; jobId: string; taskId: string; [key: string]: unknown }
  | { work: "check"; jobId: string; taskId: string; [key: string]: unknown }
  | { work: "none"; message: string };

/** The next thing to do, held for this run for half an hour. Checks come first. */
export async function takeWork(
  run: string,
  { rehearsal = false, only, now = new Date() }: { rehearsal?: boolean; only?: "draft" | "check"; now?: Date } = {},
): Promise<Work> {
  if (!isRunId(run)) throw new ContentError(400, "That runId isn’t right. Use the one start_run gave you.");
  const none = (message: string): Work => ({ work: "none", message });
  const control = await draftControl();
  if (control.paused) return none("Drafting is paused. Stop here.");
  if (!rehearsal && !paidRates()) {
    await connectDB();
    await holdPaidJobs(now);
    return none(`${OFF} Stop here.`);
  }
  const day = rehearsal ? null : (paidDayLimit() ?? 0);
  const since = new Date(now.getTime() - DAY_MS);
  let dayFull = false;
  const jobs = await CourseDraftJob.find({ status: "running", rehearsal }).sort({ at: 1 }).lean<DraftJob[]>();
  let waiting = false;
  for (const found of jobs) {
    const entry = staffCourse(found.course);
    if (!entry) continue;
    let taken = null as DraftTask | null;
    // Read before the change, not inside it: another job's step in the same moment can pass this by one step at most.
    const elsewhere = day === null ? 0 : await paidElsewhere(now, found._id);
    const job = await changeJob(found._id, (current) => {
      taken = null;
      waiting = false;
      dayFull = false;
      if (current.status !== "running") return current;
      // No budget on record, or one that isn't whole, is closed, the same as a spent one: nothing runs unmetered.
      // The job is handed to a person here, so it neither waits for ever nor blocks the next job.
      const stored = usable(current);
      const cap = capOf(current);
      if (!stored) return holdAll(current, null, now, current.budget ? DAMAGED : NO_LIMIT);
      if (isSpent(stored, cap)) return holdAll(current, stored, now, SPENT);
      // Work whose time ran out is counted now, whoever held it, at what was set aside: what it spent is unknown.
      // Its run can no longer hand it in. Left uncounted, two such tasks near the limit would each wait on the other for ever.
      let budget = stored;
      const tasks = current.tasks.map((task) => {
        if (settled(task) || !task.lease || new Date(task.lease.until) > now) return task;
        budget = lapseTask(budget, task, now, "expired");
        return { ...task, lease: null };
      });
      const open: DraftJob = budget === stored ? current : { ...current, budget, tasks };
      if (isSpent(budget, cap)) return holdAll(open, budget, now, SPENT);
      const order = [...open.tasks].sort((a, b) => Number(b.state === "check") - Number(a.state === "check"));
      for (const task of order) {
        if ((only && task.state !== only) || !mayTake(task, run, now)) continue;
        // This run already holds it and asks again: whatever it did the first time was never handed in, so that is counted too.
        // Otherwise a run whose answers are refused could take the same task for ever at no recorded cost.
        const counted = task.lease ? lapseTask(budget, task, now, "retaken") : budget;
        if (task.lease && isSpent(counted, cap)) return holdAll(open, counted, now, SPENT, task.id);
        // Spending so far and the work other runs hold must leave room, or several runs would each take "the last step".
        if (isClosed(counted, reserved(open, counted, task.id), cap)) {
          waiting = true;
          continue;
        }
        // The same for the day, across every paid job. The job stays open: it can go on when the 24 hours have moved on.
        if (day !== null && elsewhere + spentSince(counted, since) + reserved(open, counted, task.id) >= day) {
          dayFull = true;
          continue;
        }
        taken = task;
        const lease = { run, until: new Date(now.getTime() + LEASE_MINUTES * 60_000), reserveMicros: reserveOf(counted) };
        return { ...open, budget: counted, tasks: open.tasks.map((t) => (t.id === task.id ? { ...t, lease } : t)) };
      }
      return open;
    });
    if (taken) return describe(entry, job, taken);
  }
  if (dayFull) return none(`${DAY_FULL} Nothing more is handed out until some of that is more than 24 hours old. Stop here.`);
  if (waiting) return none("Nothing to take yet. The rest of this job’s spending limit is set aside for work other runs are holding. Try again when they have handed in.");
  return none("Nothing to do. If a draft still needs checking, a different run has to check it.");
}

async function describe(entry: CourseEntry, job: DraftJob, task: DraftTask): Promise<Work> {
  const course = entry.edition.key as CourseKey;
  const shared = { jobId: job._id, taskId: task.id };
  const { edition } = entry;
  const syllabus = {
    edition: edition.source.version,
    url: edition.source.syllabusUrl,
    points: edition.chapters.flatMap((c) => c.topics).find((t) => t.id === job.topicId)!.points,
  };
  if (task.state === "check") {
    if (job.kind === "notes") return { work: "check", ...shared, kind: "notes", syllabus, notes: task.body };
    // Only what a student sees. The answer, replies and hint stay here.
    const q = task.body as QuestionBody;
    return {
      work: "check",
      ...shared,
      kind: "question",
      prompt: q.prompt,
      ...(q.graph && { graph: q.graph }),
      ...(q.chart && { chart: q.chart }),
      ...(q.format === "choice" ? { format: "choice", choices: q.choices.map(({ id, md, chart }) => ({ id, md, ...(chart && { chart }) })) } : { format: "number", units: q.units }),
    };
  }
  const items = await listItems(course);
  const bank = plannedCourse(entry, items).banks.find((b) => b.topicId === job.topicId);
  if (!bank) throw new ContentError(409, "This topic no longer has a plan.");
  const notes = items.find((i) => i.kind === "section" && i.topicId === job.topicId && i.ref === job.section)!;
  const live = liveRevision(notes);
  return {
    work: "draft",
    ...shared,
    kind: job.kind === "notes" ? "notes" : "question",
    brief: job.brief,
    syllabus,
    section: { id: job.section, notes: revisionOf(notes, live ?? notes.revisions.at(-1)?.revision ?? 0)?.body ?? null, checkedByAPerson: live !== null },
    ...(task.skill && {
      skill: bank.skills.find((s) => s.id === task.skill),
      misconceptions: bank.misconceptions,
      otherPrompts: items.flatMap((i) => {
        const body = i.kind === "question" && (i.revisions.at(-1)?.body as QuestionBody | undefined);
        return body && body.skill === task.skill ? [body.prompt] : [];
      }),
    }),
    ...(task.body && { lastDraft: task.body }),
    ...(task.feedback.length && { fix: task.feedback }),
    schema: z.toJSONSchema(bodySchema(job.kind === "notes" ? "section" : "question"), { io: "input" }),
  };
}

/* ------------------------------ Handing it in ----------------------------- */

/** What a run says it used for this step, when it knows. Left out, the site works the cost out from sizes. */
const usage = z
  .object({ inputTokens: z.number().int().min(0).max(5_000_000), outputTokens: z.number().int().min(0).max(5_000_000) })
  .strict()
  .optional()
  .describe("Tokens this step used, if you know them. Leave out if you don't.");
const handed = { run: z.string(), jobId: z.string(), taskId: z.string(), usage };
export const draftSchema = z
  .object({ ...handed, body: z.record(z.string(), z.unknown()), note: words(500).min(1), source: words(300).min(1) })
  .strict();
export const solutionSchema = z
  .object({
    ...handed,
    /** A choice ID, or a number with its unit. Left out for notes. */
    answer: z.object({ choice: z.string().max(4).optional(), text: z.string().max(80).optional(), unit: z.string().max(12).optional() }).strict().optional(),
    working: words(4000).min(1),
    /** Every choice that could be defended as right. */
    defensible: z.array(z.string().max(4)).max(4).optional(),
    /** Mistakes that must be fixed. */
    mistakes: z.array(words(500).min(1)).max(10).default([]),
    /** Doubts for the reviewer, which don't stop the draft. */
    concerns: z.array(words(500).min(1)).max(10).default([]),
  })
  .strict();

function held(job: DraftJob, taskId: string, run: string, state: "draft" | "check"): DraftTask {
  const task = job.tasks.find((t) => t.id === taskId);
  if (job.status !== "running" || !task || task.state !== state || task.lease?.run !== run) {
    throw new ContentError(409, "This task isn’t yours any more. Nothing was saved. Take the next one.");
  }
  return task;
}

type Spend = { run: string; work: "draft" | "check"; usage: Usage; reported: boolean };

/**
 * Records one step and what it cost. A setback goes back to the drafter, or to
 * a person after the last try. At the step limit or the spending limit,
 * whatever is unfinished is held for a person and nothing more is handed out.
 */
function step(job: DraftJob, task: DraftTask, now: Date, change: Partial<DraftTask>, setback?: string[], spend?: Spend): DraftJob {
  const steps = job.steps + 1;
  const tries = task.tries + (setback ? 1 : 0);
  const next: DraftTask = {
    ...task,
    lease: null,
    ...change,
    tries,
    feedback: setback ?? [],
    ...(setback && { log: [...task.log, ...setback.map((message) => ({ at: now, message }))] }),
  };
  if (setback) next.state = tries >= MAX_TRIES ? "held" : "draft";
  // Read from what is stored, never taken on trust: a budget that isn't whole is not charged, and stops the job.
  const valid = usable(job);
  const budget = valid && spend ? charge(valid, { step: steps, at: now, taskId: task.id, ...spend }) : valid;
  const spent = !budget || isSpent(budget, capOf(job));
  const out = steps >= job.maxSteps;
  const moved: DraftJob = { ...job, steps, ...(budget && { budget }), tasks: job.tasks.map((t) => (t.id === task.id ? next : t)) };
  if (!out && !spent) return moved;
  return holdAll(moved, budget, now, !job.budget ? NO_LIMIT : !budget ? DAMAGED : spent ? SPENT : "The job reached its step limit", task.id);
}

/** What a step used: what the run reported, or else the size of what was sent and what came back. */
function spendOf(run: string, work: "draft" | "check", reported: Usage | undefined, sent: unknown, received: unknown): Spend {
  if (reported) return { run, work, usage: reported, reported: true };
  const size = (value: unknown) => JSON.stringify(value ?? "").length;
  return { run, work, usage: { inputTokens: tokensOf(size(sent)), outputTokens: tokensOf(size(received)) }, reported: false };
}

const limitMessage = (job: DraftJob, taskId: string) =>
  job.tasks.find((t) => t.id === taskId)!.log.at(-1)?.message === SPENT
    ? "The job reached its spending limit. Nothing more will be handed out. A person will take it from here. Stop here."
    : job.tasks.find((t) => t.id === taskId)!.log.at(-1)?.message === NO_LIMIT
      ? "The job has no spending limit on record. Nothing more will be handed out. A person will take it from here. Stop here."
      : job.tasks.find((t) => t.id === taskId)!.log.at(-1)?.message === DAMAGED
        ? "The job’s spending record is incomplete or damaged. Nothing more will be handed out. A person will take it from here. Stop here."
      : "The job reached its step limit. A person will take it from here.";

export type Outcome = { result: "sent_for_check" | "waiting_for_reviewer" | "needs_fixing" | "held"; fix?: string[]; message: string };

const setbackOutcome = (job: DraftJob, taskId: string, fix: string[]): Outcome => {
  const task = job.tasks.find((t) => t.id === taskId)!;
  if (task.state !== "held") return { result: "needs_fixing", fix, message: "Take the next task to correct it." };
  return task.log.at(-1)?.message === SPENT
    ? { result: "held", fix, message: limitMessage(job, taskId) }
    : { result: "held", fix, message: "That was the last try. A person will take it from here. Take the next task." };
};

async function draftProblems(entry: CourseEntry, job: DraftJob, task: DraftTask, raw: unknown): Promise<{ body?: Body; fix: string[] }> {
  const kind = job.kind === "notes" ? "section" : "question";
  const parsed = bodySchema(kind).safeParse(raw);
  if (!parsed.success) return { fix: shapeProblems(parsed.error).slice(0, 12) };
  const body = parsed.data;
  const [items, glossary] = await Promise.all([listItems(entry.edition.key as CourseKey), glossarySlugs(entry, job.topicId)]);
  const fix = problems(checkBody(kind, task.ref, body, checkContext(entry, items, job.topicId, task.ref, glossary))).map((f) => f.message);
  if (kind === "question") {
    const q = body as QuestionBody;
    if (q.skill !== task.skill) fix.push(`Write it for the skill “${task.skill}”.`);
    if (q.format === "number" && !q.sum) fix.push("Add the sum behind the answer, so the site can work it out too.");
  }
  return { body, fix };
}

export async function handInDraft({ run, jobId, taskId, body: raw, note, source, usage: reported }: z.infer<typeof draftSchema>, now = new Date()): Promise<Outcome> {
  await refuseWhilePaused();
  const job = await readJob(jobId);
  const entry = staffCourse(job.course)!;
  const mine = held(job, taskId, run, "draft");
  const { body, fix } = await draftProblems(entry, job, mine, raw);
  const spend = spendOf(run, "draft", reported, await describe(entry, job, mine), { body: raw, note, source });
  const saved = await changeJob(jobId, (current) =>
    step(
      current,
      held(current, taskId, run, "draft"),
      now,
      { writer: run, note, source, ...(body && { body }), ...(!fix.length && { state: "check" as const }) },
      fix.length ? fix : undefined,
      spend,
    ),
  );
  if (fix.length) return setbackOutcome(saved, taskId, fix);
  const ended = saved.tasks.find((t) => t.id === taskId)!.state === "held";
  return ended
    ? { result: "held", message: limitMessage(saved, taskId) }
    : { result: "sent_for_check", message: "Saved. A different run will solve it before a person sees it." };
}

/** Compares an answer worked out blind with ours. Disagreement always goes back, and is never put to a vote. */
export function compareSolution(q: QuestionBody, { answer = {}, working, defensible, mistakes, concerns }: Pick<z.infer<typeof solutionSchema>, "answer" | "working" | "defensible" | "mistakes" | "concerns">, by: string): { blind: BlindSolution; fix: string[] } {
  const marked = grade(q as unknown as Question, answer);
  if (!marked.valid) throw new ContentError(422, `Your answer can’t be marked: ${marked.message} Nothing was saved.`);
  const given = q.format === "choice" ? (answer.choice ?? "").toUpperCase() : [answer.text, UNITS[answer.unit as UnitId]?.label ?? answer.unit].filter(Boolean).join(" ");
  const ours = q.format === "choice" ? q.answer.toUpperCase() : `${q.answer.value} ${UNITS[q.answer.unit].label}`;
  const fix = [...mistakes];
  if (!marked.correct) fix.unshift(`This draft’s answer is ${ours}. Solved without seeing it, the answer came to ${given}. Work it out again: ${working}`);
  const others = q.format === "choice" ? (defensible ?? []).filter((id) => id !== q.answer) : [];
  if (others.length) fix.push(`Choice ${others.map((id) => id.toUpperCase()).join(" and ")} could also be defended as right.`);
  return { blind: { by, answer: given, working, agrees: !fix.length, concerns }, fix };
}

export async function handInSolution({ run, jobId, taskId, usage: reported, ...solution }: z.infer<typeof solutionSchema>, now = new Date()): Promise<Outcome> {
  await refuseWhilePaused();
  const job = await readJob(jobId);
  const task = held(job, taskId, run, "check");
  const spend = spendOf(run, "check", reported, await describe(staffCourse(job.course)!, job, task), solution);
  if (task.writer === run) throw new ContentError(409, "A draft has to be checked by a different run.");
  const author = job.rehearsal ? REHEARSER : DRAFTER;
  const { working, mistakes, concerns } = solution;
  let compared: { blind: BlindSolution; fix: string[] };
  try {
    compared =
      job.kind === "questions"
        ? compareSolution(task.body as QuestionBody, solution, author.name)
        : { blind: { by: author.name, answer: "", working, agrees: !mistakes.length, concerns }, fix: mistakes };
  } catch (error) {
    if (!(error instanceof ContentError) || error.status !== 422) throw error;
    // The answer can't be marked, but the run did the work. It is counted as a step and the task is put back,
    // so answers like this can't be sent over and over at no recorded cost.
    await changeJob(jobId, (current) => step(current, held(current, taskId, run, "check"), now, {}, undefined, spend));
    throw new ContentError(422, error.message.replace("Nothing was saved.", "The step was counted and the task put back. Take the next task."));
  }
  const { blind, fix } = compared;

  if (!fix.length) {
    const blocked = await sendToReview(job, task, author, blind, run, now);
    if (blocked) fix.push(blocked);
  }
  const saved = await changeJob(jobId, (current) =>
    step(current, held(current, taskId, run, "check"), now, { blind, ...(!fix.length && { state: "done" as const }) }, fix.length ? fix : undefined, spend),
  );
  if (fix.length) return setbackOutcome(saved, taskId, fix);
  return { result: "waiting_for_reviewer", message: "It agrees. A Physics reviewer will decide whether students get it." };
}

/** Adds the draft to the review queue. Safe to repeat after a failure part way. */
async function sendToReview(job: DraftJob, task: DraftTask, author: Actor, blind: BlindSolution, run: string, now: Date): Promise<string | null> {
  const target: ItemRef = {
    course: job.course as CourseKey,
    kind: job.kind === "notes" ? "section" : "question",
    topicId: job.topicId,
    ref: task.ref,
  };
  const item: Item | null = await getItem(target);
  const same = item?.revisions.some((r) => r.origin === "ai" && JSON.stringify(r.body) === JSON.stringify(task.body));
  if (same) return null;
  if (item?.draft || item?.review?.status === "waiting" || item?.review?.status === "sent_back") return "A person has started changing this, so the draft was not added.";
  // Someone may have paused or stopped the job since this run handed its work in.
  await refuseWhilePaused();
  held(await readJob(job._id), task.id, run, "check");
  await changeItem(target, item?.version ?? 0, (i) => submit(i, author, { body: task.body!, note: task.note, source: task.source, blind }, now), {
    create: true,
  });
  return null;
}

async function readJob(id: string): Promise<DraftJob> {
  await connectDB();
  const job = await CourseDraftJob.findById(id).lean<DraftJob | null>();
  if (!job || !staffCourse(job.course)) throw new ContentError(404, "That job doesn’t exist.");
  return job;
}

