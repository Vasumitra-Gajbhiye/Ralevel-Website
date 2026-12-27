import "server-only";
import { z } from "zod";
import { ContentError } from "../errors";
import { figureSourceSchema, type FigureRecord } from "../figure";
import { instructions, kinds } from "../mcp/instructions";
import { shapeProblems } from "../schema";
import { glossarySlugs } from "../staff";
import { changeItem, listItems } from "../store";
import { latestRevision, type Item, type ItemKind, type QuestionBody } from "../types";
import { submit, type Actor } from "../workflow";
import { checks, prompt, report, solution, solve } from "./blind";
import { examples } from "./examples";
import { drawFigure, saveFigure } from "./figures";
import { pictures } from "./pictures";
import { board, issue, lookup, release, reserve, startRun, withRun, type Run } from "./jobs";
import { available, current, LIMITS, MINIMUM, planFor, requireLease, type Lease } from "./queue";
import { course, entry, syllabus, topicContext } from "./topics";
import { validate } from "./validate";
import { calculate, preview } from "./widgets";

const next = "Call next_task with the same runId.";
const actor = (run: Run): Actor => ({ userId: "agent:" + run._id, name: "Claude Duet", canReview: false, origin: "ai" });
const target = ({ topicId, kind, ref }: Lease) => ({ course, topicId, kind, ref });
const itemFor = (items: Item[], lease: Lease) => items.find(i => i.topicId === lease.topicId && i.kind === lease.kind && i.ref === lease.ref);
const wrong = () => new ContentError(409, "Use the tool and taskId from next_task.");

async function nextTask(run: Run) {
  const held = await reserve(run);
  if (!held) return { work: "done", next: "Call stop_run and end this session." };
  const { items, lease } = held;
  const { taskId, topicId, work, kind, ref, until, purpose, point, section, skill, part } = lease;
  const own = items.filter(i => i.topicId === topicId);
  const plan = planFor(own);
  const task = { taskId, work, kind, ref, until, expiresAt: new Date(until).toISOString(), topicId, limits: LIMITS, minimum: MINIMUM };
  if (work === "check") {
    const rev = current(itemFor(items, lease)!)!;
    return { ...task, syllabusPoints: syllabus(topicId).points, body: kind === "question" ? prompt(rev.body as QuestionBody) : rev.body,
      ...(kind === "section" && { approvedPlan: plan }),
      ...await pictures(rev.body, items),
      next: "Read get_instructions for check. " + (kind === "question" ? "Solve blind and call submit_blind_answer." : "Call record_check with all six results.") };
  }
  const prior = itemFor(items, lease);
  return { ...task, ...await topicContext(topicId, items),
    assignment: { purpose, point, part, skill, section: plan?.sections.find(s => s.id === section) },
    ...(prior?.review?.status === "sent_back" && { previous: current(prior)?.body }),
    next: `Read get_instructions and get_examples for ${kind}. Call check_${kind} with taskId and body.` };
}

async function heldTask(run: Run, taskId: string) {
  const items = await listItems(course);
  const queue = await board();
  return { items, lease: requireLease(queue, available(queue, items), run._id, taskId, Date.now()) };
}

async function check(run: Run, kind: ItemKind, taskId: string, raw: unknown) {
  const { items, lease } = await heldTask(run, taskId);
  if (lease.work !== "write" || lease.kind !== kind) throw wrong();
  const result = validate(lease, raw, lease.topicId, items, await glossarySlugs(entry, lease.topicId));
  const { errors, warnings, body } = result;
  const checkId = body && !errors.length ? issue(run, { taskId, kind, body, version: lease.version }, Date.now()) : null;
  return { ok: !!checkId, errors, warnings, checkId,
    next: checkId ? `Review warnings, then call submit_${kind} with checkId.` : `Fix every error and call check_${kind} again.` };
}

async function draw(run: Run, taskId: string, raw: unknown) {
  const { items, lease } = await heldTask(run, taskId);
  if (lease.work !== "write" || lease.kind === "plan") throw wrong();
  const parsed = figureSourceSchema.safeParse(raw);
  if (!parsed.success) throw new ContentError(422, "Fix the figure source.", "problems", shapeProblems(parsed.error));
  const source = parsed.data;
  if (source.use !== (lease.kind === "section" ? "notes" : "question")) throw new ContentError(422, "Choose the figure use for this task.");
  if (items.some(i => i.kind === "figure" && i.ref === source.id)) throw new ContentError(409, "Choose a new figure ID.");
  const { svg, png, findings } = await drawFigure(source);
  const errors = findings.filter(f => f.level === "problem").map(f => f.message);
  const warnings = findings.filter(f => f.level === "warning").map(f => f.message);
  const checkId = png && !errors.length ? issue(run, { taskId, kind: "figure", version: 0, body: { source, svg, sourceRevision: 1 } }, Date.now()) : null;
  return { png, errors, warnings, ok: !!checkId, checkId, next: checkId ? "Inspect the picture and call submit_figure." : "Fix the drawing and try again." };
}

const submission = z.object({
  checkId: z.string(), wanted: z.string().trim().min(1).max(500).optional(),
  note: z.string().trim().max(500).optional(), source: z.string().trim().max(300).optional(),
});
async function save(run: Run, kind: ItemKind, args: z.infer<typeof submission>) {
  const { checkId, wanted, source, note = "Written for the topic queue" } = args;
  const ticket = lookup(run, kind, checkId, Date.now());
  const resume = kind === "figure" ? "Continue writing the assigned item." : next;
  if ("itemId" in ticket) return { ...ticket, ...(kind === "figure" && { id: ticket.itemId.split(":").at(-1) }), next: resume };
  const { lease, items } = await heldTask(run, ticket.taskId);
  if (lease.work !== "write" || (kind !== "figure" && kind !== lease.kind)) throw wrong();
  const { body, version } = ticket;
  if (kind !== "figure") {
    const { errors } = validate(lease, body, lease.topicId, items, await glossarySlugs(entry, lease.topicId));
    if (errors.length) throw new ContentError(409, "The topic changed. Check again.", "problems", errors);
  }
  // Glossary lookup can outlast the lease. Re-read the switch and lease
  // after validation, immediately before the version-checked write.
  const queue = await board();
  requireLease(queue, available(queue, items), run._id, ticket.taskId, Date.now());
  const item = kind === "figure"
    ? await saveFigure({ course, topicId: lease.topicId, actor: actor(run), source: (body as FigureRecord).source, version, note })
    : await changeItem(target(lease), version, i => submit(i, actor(run), { body, note, source }, new Date()), { create: true });
  const receipt = { checkId, kind, itemId: item._id, revision: latestRevision(item) + Number(!!item.draft), ...(wanted && { wanted }) };
  run.receipts.push(receipt);
  // A figure is named by its own ID inside a body, not by the stored item’s.
  const named = kind === "figure" ? { id: item.ref } : {};
  run.tickets = run.tickets.filter(t => t.checkId !== checkId);
  run.events.push({ action: "saved", at: new Date(), taskId: lease.taskId, ref: item.ref, topicId: lease.topicId });
  if (kind !== "figure") await release(run._id);
  return { ...receipt, ...named, next: resume };
}

async function blind(run: Run, taskId: string, input: z.infer<typeof solution> | z.infer<typeof checks>) {
  const { lease, items } = await heldTask(run, taskId);
  if (lease.work !== "check" || (lease.kind === "question") !== ("answer" in input)) throw wrong();
  const revision = current(itemFor(items, lease)!)!;
  const q = revision.body as QuestionBody;
  const result = "answer" in input ? solve(run._id, q, input) : report(run._id, input);
  // Lock the first report on this exact revision, including a disagreement.
  // No reveal is constructed until the version-checked write succeeds.
  await changeItem(target(lease), lease.version, item => {
    if (revision.blind || revision.by.userId === actor(run).userId) throw wrong();
    return { ...item, version: item.version + 1,
      revisions: item.revisions.map(r => r.revision === revision.revision ? { ...r, blind: result } : r),
      history: [...item.history, { type: "noted", revision: revision.revision, by: actor(run), at: new Date(),
        // The history is where the owner reads why.
        note: result.agrees ? "Blind check passed" : ["Blind check needs a person", "Checker’s answer — " + result.answer, ...result.concerns].join("\n") }] };
  });
  run.checks++;
  run.events.push({ action: result.agrees ? "agreed" : "escalated", at: new Date(), taskId, topicId: lease.topicId, ref: lease.ref });
  await release(run._id);
  return { agrees: result.agrees, ...(lease.kind === "question" && { key: q.answer, solution: q.solution }),
    next: result.agrees ? next : "Leave this for the owner. " + next };
}

const taskId = z.string();
const object = z.record(z.string(), z.unknown()).refine(v => JSON.stringify(v).length <= 200_000, "Shorten the draft.");
const draft = { taskId, body: object };
const guide = { kind: kinds };
const runId = z.string();
type Reply = { next: string; png?: Uint8Array | null };
function tool<S extends z.ZodRawShape>(description: string, shape: S, call: (run: Run, args: z.infer<z.ZodObject<S>>) => Promise<Reply>) {
  return { description, shape: { runId, ...shape }, call: (name: string, args: Record<string, unknown>) =>
    withRun(args.runId as string, name, args, run => call(run, z.object(shape).parse(args))) };
}

export const tools = {
  start_run: { description: "Start once per session.", shape: {}, call: startRun },
  next_task: tool("Lease the next task or resume the current one.", {}, nextTask),
  run_status: tool("See usage and activity for this run.", {}, async r => {
    const { paused } = await board();
    return {
      paused, stopped: r.stopped, topics: r.topics, checks: r.checks, tokens: r.tokens, micros: r.micros,
      events: r.events, receipts: r.receipts, limits: LIMITS,
      next: r.stopped || paused ? "End the session." : next,
    };
  }),
  stop_run: tool("Stop this run and release its work.", {}, async r => {
    if (!r.stopped) r.events.push({ at: new Date(), action: "stop_run" });
    r.stopped = true;
    r.tickets = [];
    await release(r._id);
    return { next: "End the session." };
  }),
  get_instructions: tool("Read the guide and JSON schema for a kind.", guide, async (_, a) => instructions(a.kind)),
  get_examples: tool("Read approved model examples or widget samples.", guide, async (_, a) => ({
    examples: examples(a.kind, await listItems(course)), next: "Use the structure. Write fresh material for your task.",
  })),
  get_topic: tool("Read the syllabus, plan, older notes and reviewer feedback.", { topicId: z.string() }, async (_, a) => ({
    ...await topicContext(a.topicId, await listItems(course)), next: "Continue the assigned task.",
  })),
  calculate: tool("Evaluate a sum without units. Data-sheet constants are known by name.", { sum: z.string().max(200) }, async (_, a) => {
    const result = calculate(a.sum);
    return { ...result, next: result.ok ? "Check the unit and continue." : "Fix the sum and call calculate again." };
  }),
  draw_figure: tool("Draw and check a kit figure for this task.", { taskId, source: object }, (r, a) => draw(r, a.taskId, a.source)),
  preview_interactive: tool("Inspect a widget at its starting values, with a picture and tables.", { block: object }, async (run, a) => {
    const result = await preview(a.block, run._id);
    return { ...result, next: result.ok ? "Check the picture, text and values before adding this block." : "Fix every error and preview it again." };
  }),
  check_plan: tool("Check a topic plan.", draft, (r, a) => check(r, "plan", a.taskId, a.body)),
  check_section: tool("Check a section and quick revision.", draft, (r, a) => check(r, "section", a.taskId, a.body)),
  check_question: tool("Check one question and its answer.", draft, (r, a) => check(r, "question", a.taskId, a.body)),
  submit_plan: tool("Save the checked plan for review.", submission.shape, (r, a) => save(r, "plan", a)),
  submit_section: tool("Save the checked section for review.", submission.shape, (r, a) => save(r, "section", a)),
  submit_question: tool("Save the checked question for review.", submission.shape, (r, a) => save(r, "question", a)),
  submit_figure: tool("Save a checked drawing as a draft.", submission.shape, (r, a) => save(r, "figure", a)),
  submit_blind_answer: tool("Lock your answer and compare with the key. answer is { choice: \"b\" } for a choice question, or { text: \"6.8\", unit: \"m/s2\" } with a unit from the question for a number one.", { taskId, ...solution.shape }, (r, a) => blind(r, a.taskId, solution.parse({ answer: a.answer, working: a.working, concerns: a.concerns }))),
  record_check: tool("Record all six checks on a section or plan.", { taskId, checks }, (r, a) => blind(r, a.taskId, a.checks)),
};
