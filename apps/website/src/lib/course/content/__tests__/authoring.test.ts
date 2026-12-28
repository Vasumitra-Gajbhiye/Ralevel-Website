import { afterEach, describe, expect, it, vi } from "vitest";
import { prompt, solve } from "../authoring/blind";
import { examples } from "../authoring/examples";
import { account, issue, lookup, type Run } from "../authoring/jobs";
import { available, claim, emptyQueue, finished, LIMITS, progress, questions, requireLease } from "../authoring/queue";
import { course, syllabus } from "../authoring/topics";
import { maths, validate } from "../authoring/validate";
import { instructions, kinds } from "../mcp/instructions";
import type { TopicPlan } from "../plan";
import { QUESTION_RECORDINGS } from "../recordings";
import { newItem, seedItems } from "../seeds";
import type { Item, QuestionBody, SectionBody } from "../types";
import { approve, requestChanges, submit } from "../workflow";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
afterEach(() => vi.unstubAllEnvs());

const topicId = "7.1";
const points = [...syllabus(topicId).points];
const plan: TopicPlan = {
  topicId, points, sections: [{ id: "waves", title: "Waves", points: points.map(p => p.id), parts: [{ id: "ripple", title: "See a ripple" }] }],
  skills: [{ id: "read-wave", section: "waves", title: "Read waves" }], misconceptions: [],
  checks: { waves: [{ question: "ripple-check", title: "Try it", part: "ripple" }] }, reserves: { "read-wave": "ripple-later" },
};
const writer = { origin: "ai", canReview: false, name: "Writer", userId: "agent:one" } as const;
const person = { origin: "person", canReview: true, name: "Owner", userId: "owner" } as const;
const now = new Date();
const draft = submit(newItem(course, "plan", topicId, topicId), writer, { body: plan }, now);
const signed = approve(draft, person, { revision: 1 }, now);
const usage = () => ({ topics: [] as string[], checks: 0, tokens: 0, micros: 0 });
const question = QUESTION_RECORDINGS["signed-area"].drafts[1];

describe("finished topics", () => {
  const model = seedItems(course).map(i => i.kind === "plan" || !i.review ? i : approve(i, person, { revision: i.review.revision }, now));

  it("counts 2.1 as done although its outline from the code was never signed", () => {
    expect(finished("2.1", model, true)).toBe(true);
    expect(finished("2.1", model, false)).toBe(false);
    expect(finished("2.1", seedItems(course), true)).toBe(false);
  });

  it("comes back when a question is sent back or a new plan waits", () => {
    const sent = seedItems(course).find(i => i.kind === "question")!;
    const back = requestChanges(sent, person, { revision: sent.review!.revision, reasons: ["typo"], note: "Fix it" }, now);
    expect(finished("2.1", model.map(i => i._id === sent._id ? back : i), true)).toBe(false);
    const outline = model.find(i => i.kind === "plan")!;
    const replan = submit(outline, writer, { body: { ...(outline.revisions[0].body as TopicPlan), misconceptions: [] } }, now);
    expect(finished("2.1", model.map(i => i === outline ? replan : i), true)).toBe(false);
  });
});

describe("authoring queue", () => {
  it("starts paused and checks the switch on both claim and submission", () => {
    const queue = emptyQueue();
    expect(() => claim(queue, [], "one", usage(), 0)).toThrow(/paused/);
    expect(() => requireLease(queue, [], "one", "task", 0)).toThrow(/paused/);
  });

  it("waits for human approval, then assigns blank sections, questions and independent checks in order", () => {
    expect(progress(topicId, []).tasks[0].kind).toBe("plan");
    expect(progress(topicId, [draft]).tasks).toEqual([]);
    expect(progress(topicId, [approve(draft, { ...person, userId: writer.userId }, { revision: 1 }, now)]).tasks).toEqual([]);
    const blank = newItem(course, "section", "waves", topicId);
    expect(progress(topicId, [signed, blank]).tasks.map(t => t.kind)).toEqual(["section"]);
    const section = submit(blank, writer, { body: { blocks: [] } as unknown as SectionBody }, now);
    const slots = questions(plan, []);
    expect(slots).toHaveLength(points.length * 2 + 2);
    expect(progress(topicId, [signed, section]).tasks.map(t => t.ref)).toEqual(slots.map(t => t.ref));
    const items = [signed, section, ...slots.map(s => submit(newItem(course, "question", s.ref, topicId), writer,
      { body: { ...question, points: [s.point ?? points[0].id] } }, now))];
    const queue = { paused: false, topics: [topicId], leases: [] };
    const tasks = available(queue, items);
    expect(tasks.every(t => t.work === "check")).toBe(true);
    expect(claim(queue, tasks, "one", usage(), 0)).toBeNull();
    expect(claim(queue, tasks, "two", { ...usage(), checks: LIMITS.checks }, 0)).toBeNull();
    expect(claim(queue, tasks, "two", usage(), 0)?.work).toBe("check");
  });

  it("counts a practice question for its primary point, matching the coverage page", () => {
    const [first, second] = points;
    const body: QuestionBody = { ...question, points: [first.id, second.id] };
    const existing = submit(newItem(course, "question", "two-points", topicId), writer, { body }, now);
    const slots = questions(plan, [existing]);
    expect(slots.filter(s => s.ref === existing.ref).map(s => s.point)).toEqual([first.id]);
    const forSecond = slots.filter(s => s.point === second.id);
    expect(forSecond.map(s => s.ref)).toEqual(["practice-7-1-2-1", "practice-7-1-2-2"]);
    expect(validate(forSecond[0], body, topicId, [signed]).errors.join()).toContain("list it first");
    const later = submit(newItem(course, "question", forSecond[1].ref, topicId), writer,
      { body: { ...question, points: [second.id] } }, now);
    expect(questions(plan, [existing, later]).filter(s => s.point === second.id)).toEqual(expect.arrayContaining(forSecond));
  });

  it("keeps parallel claims apart, rejects a late hand-in and permits takeover", () => {
    const queue = { paused: false, topics: [topicId], leases: [] };
    const tasks = available(queue, []);
    expect(claim(queue, tasks, "one", { ...usage(), topics: ["1.1", "1.2"] }, 0)).toBeNull();
    const held = claim(queue, tasks, "one", usage(), 0)!;
    expect(claim(queue, tasks, "one", usage(), 1)).toEqual(held);
    expect(claim(queue, tasks, "two", usage(), 1)).toBeNull();
    expect(() => requireLease(queue, tasks, "two", held.taskId, 1)).toThrow();
    expect(() => requireLease(queue, tasks, "one", held.taskId, held.until)).toThrow();
    expect(claim(queue, tasks, "two", usage(), held.until)?.taskId).not.toBe(held.taskId);
    expect(() => requireLease(queue, tasks, "one", held.taskId, held.until + 1)).toThrow();
  });

  it("expires a check at 45 minutes and replays a used receipt without another body", () => {
    const run = { tickets: [], receipts: [] } as unknown as Run;
    const checkId = issue(run, { taskId: "slot", kind: "plan", version: 0, body: plan }, 0);
    expect(lookup(run, "plan", checkId, 1)).toHaveProperty("body", plan);
    expect(() => lookup(run, "section", checkId, 1)).toThrow();
    expect(() => lookup(run, "plan", checkId, 45 * 60_000)).toThrow();
    run.receipts.push({ kind: "plan", checkId, itemId: draft._id, revision: 1 });
    expect(lookup(run, "plan", checkId, 50 * 60_000)).toEqual(run.receipts[0]);
  });

  it("uses the optional price limit and always enforces estimated tokens", () => {
    vi.stubEnv("COURSE_DRAFT_BUDGET", undefined);
    const run = usage();
    account(run, "small", "result");
    expect(run.tokens).toBeGreaterThan(0);
    expect(() => account({ ...run, tokens: LIMITS.tokens }, "", "")).toThrow(/limit/);
    vi.stubEnv("COURSE_DRAFT_BUDGET", "limit=0.01,in=10.00,out=20.00");
    expect(() => account(run, "a".repeat(5000), "")).toThrow(/limit/);
  });
});

describe("checks and examples", () => {
  it("serialises every kind's guide and schema", () => {
    for (const kind of kinds.options) expect(JSON.stringify(instructions(kind))).toContain("schema");
  });
  it("only serves approved examples and each passes its own dry run", () => {
    const seeds = seedItems(course);
    const items = seeds.map(i => approve(i, person, { revision: i.review!.revision }, now));
    for (const kind of ["plan", "section", "question"] as const) {
      expect(examples(kind, seeds)).toEqual([]);
      const served = examples(kind, items) as { ref: string; body: unknown }[];
      expect(served.length, kind).toBeGreaterThan(0);
      for (const { ref, body } of served) expect(validate({ kind, ref }, body, "2.1", items).errors).toEqual([]);
    }
  });
  it("collects maths errors even outside the editor's Markdown fields", () => {
    expect(maths({ title: "$v = u + at$", tex: "v^2" })).toEqual([]);
    expect(maths({ title: "\\frac{a}{b}", summary: "$\\badcommand$", tex: "\\frac{" })).toHaveLength(3);
  });
  it("checks every sum and flags similar prompts", () => {
    const slot = { kind: "question" as const, ref: "other" };
    const items = seedItems(course);
    items.push(submit(newItem(course, "question", "tram", "2.1"), writer, { body: question }, now));
    const result = validate(slot, { ...question, sum: "2+2" }, "2.1", items);
    expect(result.errors.join()).toContain("sum");
    expect(result.warnings.join()).toContain("alike");
    expect(validate(slot, { ...question, sum: undefined }, "2.1", items).errors.join()).toContain("Supply the sum");
  });
  it("keeps keys and feedback private and marks both answer formats on the server", () => {
    const choice = QUESTION_RECORDINGS["reading-graphs"].drafts[0] as QuestionBody;
    for (const body of [question, choice]) expect(JSON.stringify(prompt(body))).not.toMatch(/answer|right|reply|solution|hint|sum|misconception/);
    const input = { working: "Independent working", concerns: [] };
    expect(solve("two", choice, { ...input, answer: { choice: "a" } }).agrees).toBe(true);
    expect(solve("two", choice, { ...input, answer: { choice: "b" } }).agrees).toBe(false);
    expect(solve("two", question, { ...input, answer: { text: "13", unit: "m" } }).agrees).toBe(true);
    expect(solve("two", question, { ...input, answer: { text: "5", unit: "m" } }).agrees).toBe(false);
  });
});
