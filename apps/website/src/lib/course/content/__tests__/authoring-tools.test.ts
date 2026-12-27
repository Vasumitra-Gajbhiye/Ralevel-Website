// The whole loop through the real tools, with the two collections held in
// memory. No database, network or model.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildCoursesMcpServer } from "../mcp/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tools } from "../authoring";
import { samples } from "../authoring/widgets";
import { configure } from "../authoring/jobs";
import { pictures } from "../authoring/pictures";
import { syllabus } from "../authoring/topics";
import { validate } from "../authoring/validate";
import { ContentError } from "../errors";
import type { TopicPlan } from "../plan";
import { QUESTION_RECORDINGS } from "../recordings";
import { itemId, newItem } from "../seeds";
import type { Item, QuestionBody } from "../types";
import { approve } from "../workflow";

const memory = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  items: new Map<string, unknown>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/models/Topic", () => ({ default: { findOne: () => ({ lean: async () => null }) } }));
vi.mock("@/lib/data/curriculum", () => ({ getGlossaryTerms: async () => [] }));
vi.mock("@/lib/mongodb", () => {
  type Doc = Record<string, unknown> & { _id: string; busyUntil?: number; version?: number; paused?: boolean; leases?: { runId: string }[] };
  const get = (id: string) => memory.docs.get(id) as Doc | undefined;
  const put = (doc: Doc) => void memory.docs.set(doc._id, structuredClone(doc));
  const collection = {
    findOne: async ({ _id }: Doc) => structuredClone(get(_id)) ?? null,
    insertOne: async (doc: Doc) => put(doc),
    findOneAndUpdate: async ({ _id }: Doc, { $set }: { $set: Partial<Doc> }) => {
      const doc = get(_id);
      if (!doc || doc.busyUntil! > Date.now()) return null;
      put({ ...doc, ...$set });
      return structuredClone(get(_id));
    },
    replaceOne: async (filter: Doc, next: Doc) => {
      const found = get(filter._id)?.busyUntil === filter.busyUntil;
      if (found) put(next);
      return { matchedCount: Number(found) };
    },
    updateOne: async (filter: Doc & { "leases.runId"?: string }, change: Record<string, Partial<Doc>>, options?: { upsert?: boolean }) => {
      let doc = get(filter._id);
      if (!doc && options?.upsert) doc = { _id: filter._id, ...change.$setOnInsert };
      const holder = filter["leases.runId"];
      if (!doc || (filter.version !== undefined && doc.version !== filter.version) ||
        (filter.paused !== undefined && doc.paused !== filter.paused) ||
        (holder && !doc.leases?.some(l => l.runId === holder))) return { matchedCount: 0 };
      put({
        ...doc, ...change.$set,
        version: (doc.version ?? 0) + (change.$inc ? 1 : 0),
        ...(change.$pull && { leases: doc.leases!.filter(l => l.runId !== holder) }),
      });
      return { matchedCount: 1 };
    },
  };
  return { default: async () => ({ connection: { db: { collection: () => collection } } }) };
});
vi.mock("../store", async original => {
  const actual = await original<typeof import("../store")>();
  const listItems = async () => {
    const items = structuredClone([...memory.items.values()]) as Item[];
    // As the real store does: an approved plan opens a blank for each section.
    for (const plan of [...items]) {
      for (const { id } of actual.approvedPlan(plan)?.sections ?? []) {
        const blank = newItem(plan.course, "section", id, plan.topicId);
        if (!items.some(i => i._id === blank._id)) items.push(blank);
      }
    }
    return items;
  };
  const changeItem: typeof actual.changeItem = async (target, version, change) => {
    const id = itemId(target.course, target.kind, target.ref, target.topicId);
    const item = (memory.items.get(id) as Item | undefined) ?? newItem(target.course, target.kind, target.ref, target.topicId);
    if (item.version !== version) throw new ContentError(409, "Someone else changed this.", "stale");
    const next = change(structuredClone(item));
    memory.items.set(id, next);
    return next;
  };
  return { ...actual, listItems, changeItem };
});

const topicId = "7.1";
const points = [...syllabus(topicId).points];
const plan: TopicPlan = {
  topicId, points,
  sections: [{ id: "waves", title: "Waves", points: points.map(p => p.id), parts: [{ id: "ripple", title: "See a ripple" }] }],
  skills: [{ id: "read-wave", section: "waves", title: "Read waves" }], misconceptions: [],
  checks: { waves: [{ question: "ripple-check", title: "Try it", part: "ripple" }] },
  reserves: { "read-wave": "ripple-later" },
};
const section = {
  blocks: [
    { kind: "goal", id: "ripple", title: "See a ripple" },
    { kind: "text", id: "ripple-idea", md: "A wave carries energy. The water itself stays where it is." },
  ],
  quick: {
    points: ["A wave carries energy.", "The water does not travel along.", "Each point moves up and down."],
    trap: "The water does not move along with the wave.",
    recall: { prompt: "What does a wave carry?", answer: "Energy." },
  },
};
const base = QUESTION_RECORDINGS["signed-area"].drafts[1] as Extract<QuestionBody, { format: "number" }>;
const question = (skill: string, point?: string) => ({
  ...base, skill, points: [point ?? points[0].id], slips: base.slips.map(({ misconception: _, ...slip }) => slip),
  explain: { section: "waves", block: "ripple-idea", title: "See a ripple" },
});

type Reply = Record<string, never> & {
  runId: string; taskId: string; checkId: string; itemId: string; work: string; kind: "plan" | "section" | "question";
  ref: string; ok: boolean; errors: string[]; agrees: boolean; assignment: { point?: string }; next: string;
};
const call = async (name: keyof typeof tools, args: Record<string, unknown> = {}) =>
  (await tools[name].call(name, args)) as unknown as Reply;
const start = async () => (await call("start_run")).runId;

async function write(runId: string, task: Reply, body: unknown) {
  const checked = await call(`check_${task.kind}`, { runId, taskId: task.taskId, body });
  expect(checked.errors, task.ref).toEqual([]);
  return call(`submit_${task.kind}`, { runId, checkId: checked.checkId });
}
function sign(kind: Item["kind"]) {
  const [id, item] = [...memory.items as Map<string, Item>].find(([, i]) => i.kind === kind)!;
  memory.items.set(id, approve(item, { userId: "owner", name: "Owner", canReview: true, origin: "person" },
    { revision: item.review!.revision }, new Date()));
}
const items = () => [...memory.items.values()] as Item[];
const verdicts = Object.fromEntries(["syllabusCoverage", "examplesReworked", "formulaConditions", "readingLevel", "ukEnglish", "originalWording"]
  .map(k => [k, { passed: true, note: "Read and agreed." }]));

beforeEach(async () => {
  memory.docs.clear();
  memory.items.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  await configure({ topics: [topicId] }, "owner");
});
afterEach(() => vi.useRealTimers());

describe("the authoring loop", () => {
  it("does nothing until a person un-pauses it, and a pause drops the work in hand", async () => {
    const runId = await start();
    await expect(call("next_task", { runId })).rejects.toThrow(/paused/);
    expect((await call("run_status", { runId })).next).toMatch(/End/);
    await configure({ paused: false }, "owner");
    const task = await call("next_task", { runId });
    const checked = await call("check_plan", { runId, taskId: task.taskId, body: plan });
    await configure({ paused: true }, "owner");
    await expect(call("submit_plan", { runId, checkId: checked.checkId })).rejects.toThrow(/paused/);
    await configure({ paused: false }, "owner");
    await expect(call("submit_plan", { runId, checkId: checked.checkId })).rejects.toThrow(/expired or changed/);
    expect(items()).toEqual([]);
  });

  it("replays only matching receipts after a stop or pause", async () => {
    await configure({ paused: false }, "owner");
    const runId = await start();
    const saved = await write(runId, await call("next_task", { runId }), plan);
    const args = { runId, checkId: saved.checkId };
    await configure({ paused: true }, "owner");
    expect((await call("submit_plan", args)).itemId).toBe(saved.itemId);
    await expect(call("submit_section", args)).rejects.toThrow(/paused/);
    await call("stop_run", { runId });
    expect((await call("submit_plan", args)).itemId).toBe(saved.itemId);
    await expect(call("submit_plan", { runId, checkId: "unknown" })).rejects.toThrow(/stopped/);
    expect(items()[0].revisions).toHaveLength(1);
  });

  it("writes in order, waits for the owner and keeps the blind check apart", async () => {
    await configure({ paused: false }, "owner");
    const writer = await start();

    const planTask = await call("next_task", { runId: writer });
    expect([planTask.work, planTask.kind]).toEqual(["write", "plan"]);
    const bad = await call("check_plan", { runId: writer, taskId: planTask.taskId, body: { ...plan, skills: [] } });
    expect([bad.ok, bad.checkId]).toEqual([false, null]);
    const saved = await write(writer, planTask, plan);
    // A retried hand-in returns the stored item and saves nothing more.
    const checkId = (saved as Reply).checkId;
    expect((await call("submit_plan", { runId: writer, checkId })).itemId).toBe(saved.itemId);
    expect(items()).toHaveLength(1);
    expect(items()[0].review?.status).toBe("waiting");
    expect(items()[0].approvals).toEqual([]);

    // No section work until a person approves the plan.
    expect((await call("next_task", { runId: writer })).work).toBe("done");
    sign("plan");
    const first = await call("next_task", { runId: writer });
    expect(first.kind).toBe("section");

    // A second run gets nothing while the lease lasts, then takes it over.
    const other = await start();
    expect((await call("next_task", { runId: other })).work).toBe("done");
    const late = await call("check_section", { runId: writer, taskId: first.taskId, body: section });
    expect(late.errors).toEqual([]);
    vi.setSystemTime(Date.now() + 31 * 60_000);
    const taken = await call("next_task", { runId: other });
    expect(taken.ref).toBe("waves");
    await expect(call("submit_section", { runId: writer, checkId: late.checkId })).rejects.toThrow(/expired or changed/);
    await write(other, taken, section);

    const third = await start();
    let written = 0;
    let task = await call("next_task", { runId: third });
    for (; task.work === "write"; task = await call("next_task", { runId: third })) {
      expect(task.kind).toBe("question");
      // The real checks refuse a repeated prompt, so each one names its task.
      const body = question("read-wave", task.assignment.point);
      await write(third, task, { ...body, prompt: `${body.prompt} Use tram ${"abcdefghijklmnopqrstuvwxyz"[written]}.` });
      written++;
    }
    expect(written).toBe(points.length * 2 + 2);

    // The writer of the questions is given only other runs' work to check.
    expect([task.work, task.kind]).toEqual(["check", "plan"]);
    await call("stop_run", { runId: third });
    const checker = await start();
    const seen: string[] = [];
    let disagreed = false;
    for (task = await call("next_task", { runId: checker }); task.work !== "done"; task = await call("next_task", { runId: checker })) {
      expect(task.work).toBe("check");
      seen.push(task.kind);
      if (task.kind !== "question") {
        expect((await call("record_check", { runId: checker, taskId: task.taskId, checks: verdicts })).agrees).toBe(true);
        continue;
      }
      expect(JSON.stringify((task as unknown as { body: unknown }).body)).not.toMatch(/"(answer|sum|solution|hint|reply)"/);
      if (!disagreed) {
        await expect(call("get_topic", { runId: checker, topicId })).rejects.toThrow(/blind/);
        await expect(call("get_examples", { runId: checker, kind: "question" })).rejects.toThrow(/blind/);
        expect((await call("get_instructions", { runId: checker, kind: "check" })).next).toContain("submit_blind_answer");
      }
      const text = disagreed ? "13" : "5";
      disagreed = true;
      const result = await call("submit_blind_answer", { runId: checker, taskId: task.taskId, answer: { text, unit: "m" }, working: "Worked alone." });
      expect(result.agrees).toBe(text === "13");
      expect(result.key).toMatchObject({ value: 13 });
      if (!result.agrees) {
        await expect(call("submit_blind_answer", { runId: checker, taskId: task.taskId, answer: { text: "13", unit: "m" }, working: "Changed my mind." })).rejects.toThrow(/expired or changed/);
      }
    }
    expect(seen.filter(k => k === "question")).toHaveLength(written);
    expect(seen).toContain("plan");
    expect(seen).toContain("section");
    expect(items().flatMap(i => i.history.map(e => e.note ?? "")).join()).toContain("Checker’s answer — 5 m");
    // Nothing an agent did approved anything.
    expect(items().flatMap(i => i.approvals.map(a => a.by.userId))).toEqual(["owner"]);
    const status = await call("run_status", { runId: checker }) as unknown as { events: { action: string }[] };
    expect(status.events.map(e => e.action)).toEqual(expect.arrayContaining(["start_run", "check", "agreed", "escalated"]));
    await call("stop_run", { runId: checker });
    await expect(call("next_task", { runId: checker })).rejects.toThrow(/stopped/);
  });
});

describe("helper tools", () => {
  beforeEach(() => configure({ paused: false }, "owner"));

  it("works sums with data-sheet constants", async () => {
    const runId = await start();
    expect(await call("calculate", { runId, sum: "2 * g" })).toMatchObject({ ok: true, value: 19.62 });
    expect(await call("calculate", { runId, sum: "2 m" })).toMatchObject({ ok: false });
  });

  it("previews every gallery sample from the real widget kit", async () => {
    const runId = await start();
    const served = await call("get_examples", { runId, kind: "interactive" }) as unknown as { examples: unknown[] };
    expect(served.examples).toEqual(samples);
    for (const block of samples) {
      const result = await call("preview_interactive", { runId, block }) as unknown as { ok: boolean; text: string; values: unknown; png: Buffer };
      expect(result.ok, block.id).toBe(true);
      expect(result.text).toBeTruthy();
      expect(result.values).toBeTruthy();
      expect(result.png.subarray(1, 4).toString()).toBe("PNG");
    }
    await expect(call("preview_interactive", { runId, block: { kind: "interactive" } })).rejects.toThrow(/get_examples/);
  });

  it("sends a PNG content block alongside the values in an MCP reply", async () => {
    const server = buildCoursesMcpServer();
    const client = new Client({ name: "test", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    await client.connect(b);
    try {
      const result = await client.callTool({ name: "preview_interactive", arguments: { runId: await start(), block: samples[0] } });
      expect(result.content).toEqual([
        { type: "text", text: expect.stringContaining('"values"') },
        { type: "image", mimeType: "image/png", data: expect.stringMatching(/^iVBOR/) },
      ]);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("checks widgets inside a section and refuses figures that don't exist", () => {
    for (const block of samples) {
      const { errors } = validate({ kind: "section", ref: "waves" }, { ...section, blocks: [...section.blocks, block] }, topicId, []);
      if (block.widget === "step-through-figure") expect(errors.join(), block.id).toContain("is missing or hidden");
      else expect(errors, block.id).toEqual([]);
    }
  });

  it("draws a figure, saves it as a draft and lets the section name it", async () => {
    const runId = await start();
    await write(runId, await call("next_task", { runId }), plan);
    sign("plan");
    const task = await call("next_task", { runId });
    const source = {
      id: "ripple-shape", use: "notes", subject: "physics", recipe: "wave", point: "7.1.1",
      title: "A ripple", desc: "A smooth line rises and falls once across the page, showing one ripple on water.",
      numbers: {}, colours: {}, height: 260,
      parts: [{ part: "curve", points: [[30, 130], [175, 25], [320, 130], [465, 235], [610, 130]] }],
    };
    const drawn = await call("draw_figure", { runId, taskId: task.taskId, source }) as Reply & { png: Uint8Array };
    expect(drawn.errors).toEqual([]);
    expect(drawn.png.length).toBeGreaterThan(0);
    const saved = await call("submit_figure", { runId, checkId: drawn.checkId }) as Reply & { revision: number };
    const figure = items().find(i => i.kind === "figure")!;
    expect([saved.revision, figure.revisions.length, !!figure.draft, figure.approvals]).toEqual([1, 0, true, []]);
    const block = { kind: "figure", figure: { id: "ripple-shape", revision: saved.revision }, caption: "One ripple." };
    const stages = ["Start", "End"].map(title => ({ title, figure: block.figure, explanation: "Track the ripple." }));
    const steps = { kind: "interactive", widget: "step-through-figure", caption: "A wave", settings: { stages } };
    const own = await call("preview_interactive", { runId, block: steps });
    const other = await call("preview_interactive", { runId: await start(), block: steps });
    expect(own.warnings).not.toContainEqual(expect.stringContaining("needs an approved notes figure"));
    expect(other.warnings).toContainEqual(expect.stringContaining("needs an approved notes figure"));
    await write(runId, task, { ...section, blocks: [...section.blocks, block] });

    // A checker is told what the figure shows, and nothing from its source.
    const written = items().find(i => i.kind === "section")!.revisions[0].body;
    expect(await pictures(written, items())).toEqual({ figures: [{ id: "ripple-shape", revision: 1, desc: source.desc }] });
  });
});
