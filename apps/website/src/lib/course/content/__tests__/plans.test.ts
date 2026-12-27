import { actionSchema, checkBody, checkContext } from "../staff";
import { listRows, unwrittenQuestions } from "../views";
import { pointCoverage } from "../coverage";
import { checkPlan } from "../plan-checks";
import { describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import { findEntry } from "../../registry";
import { courseSettings } from "../../settings";
import { buildLive, servedRevisions } from "../build";
import { topicPlanSchema, type TopicPlan } from "../plan";
import { newItem, seedItems } from "../seeds";
import { revisionOf, type Item, type QuestionBody, type SectionBody } from "../types";
import { approve, hideItem, submit } from "../workflow";
import { at, reviewer, robot } from "./helpers";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));

const key = courseSettings.key;
const entry = findEntry(key)!;
const topic = courseSettings.topics(entry.edition).find((t) => t.id === "3.1")!;
const seed = seedItems(key);
const model = seed.find((i) => i.kind === "plan")!;
const outline: TopicPlan = {
  topicId: topic.id, points: [...topic.points],
  sections: [{ id: "forces", title: "Forces", points: topic.points.map((p) => p.id), parts: [{ id: "push", title: "A push" }] }],
  skills: [{ id: "add-forces", title: "Add forces", section: "forces" }], misconceptions: [],
  checks: { forces: [{ question: "add", title: "Add", part: "push" }] }, reserves: { "add-forces": "later" },
};
const plan = submit(newItem(key, "plan", topic.id, topic.id), robot, { body: outline }, at(1));
const approved = approve(plan, reviewer, { revision: 1 }, at(2));
const live = (...items: Item[]) => buildLive(entry, questionBanks(key), items,
  (i, n) => revisionOf(items.find((item) => item._id === i._id)!, n)!.body, { drafts: false });

describe("plan assembly", () => {
  it("seeds the model from the latest goals without approving its draft", () => {
    expect(model._id).toBe(`${key}:plan:2.1`);
    expect(servedRevisions(model, true)).toEqual([]);
    expect(topicPlanSchema.parse(model.revisions[0].body).sections.flatMap((s) => s.parts)).toHaveLength(14);
    expect(live(model).banks[0].checks).toEqual(questionBanks(key)[0].checks);
  });

  it("offers a blank section to staff only while its plan is approved", () => {
    const blank = newItem(key, "section", "forces", topic.id);
    const row = (item: Item) => listRows(entry, [item, blank], new Map()).find((r) => r.kind === "section");
    expect(row(plan)).toBeUndefined();
    expect(row(approved)).toMatchObject({ status: "empty", sectionTitle: "Forces", revision: 0, live: false });
    expect(row(hideItem(approved, reviewer, { reason: "Needs changes" }, at(3)))).toBeUndefined();
  });

  it("uses the planned check and reserve IDs until someone starts writing them", () => {
    const bank = live(approved).banks.find((b) => b.topicId === topic.id)!;
    const rows = listRows(entry, [...seed, approved], new Map()).filter((r) => r.status === "empty");
    expect(rows.map((r) => [r.ref, r.section])).toEqual([["add", "forces"], ["later", "forces"]]);
    expect(unwrittenQuestions(bank, new Set(["add"]))).toEqual([
      { ref: "later", section: "forces", title: "Reserve · Add forces", skill: "add-forces" },
    ]);
    expect(unwrittenQuestions(bank, new Set(["add", "later"]))).toEqual([]);
  });

  it("counts separate checks, practice and reserves against the approved topic evidence", () => {
    const id = topic.points[0].id;
    const body = seed.find((i) => i.kind === "section")!.revisions.at(-1)!.body as SectionBody;
    const example = body.blocks.find((b) => b.kind === "example")!;
    const sectionBody: SectionBody = {
      blocks: [{ kind: "goal", id: "push", title: "A push" }, { kind: "text", id: "mass", md: "Mass resists acceleration." }, { ...example, id: "show" }],
      quick: { ...body.quick, points: ["Mass resists acceleration."] },
    };
    const evidence = { [id]: { section: "forces", explain: "mass", example: "show", quick: ["mass"] } };
    const outlineItem = approve(submit(plan, robot, { body: { ...outline, evidence } }, at(3)), reviewer, { revision: 2 }, at(4));
    const notes = approve(submit(newItem(key, "section", "forces", topic.id), robot, { body: sectionBody }, at(4)), reviewer, { revision: 1 }, at(5));
    const question = seed.find((i) => i.kind === "question")!.revisions[0].body as QuestionBody;
    const questions = ["add", "first", "second", "later"].map((ref) => {
      const body: QuestionBody = { ...question, skill: "add-forces", points: [id], prompt: ref, explain: { section: "forces", block: "mass", title: "Mass" } };
      return approve(submit(newItem(key, "question", ref, topic.id), robot, { body }, at(6)), reviewer, { revision: 1 }, at(7));
    });
    const items = [outlineItem, notes, ...questions];
    const course = live(...items);
    const points = pointCoverage(course, course.banks.find((b) => b.topicId === topic.id), items, topic.id);
    expect(points).toHaveLength(topic.points.length);
    expect(points[0].approved).toBe(true);
    expect(points[0].parts.filter((p) => p.key !== "cards").map((p) => p.have)).toEqual([1, 1, 1, 1, 2, 1]);
    expect(points[1].parts.every((part) => !part.have)).toBe(true);
  });

  it("uses the last approval for both the lesson and bank until hidden", () => {
    expect(live(plan).banks.some((b) => b.topicId === topic.id)).toBe(false);
    const edited = submit(approved, robot, { body: { ...outline, checks: {} } }, at(3));
    expect(live(edited).lessons).toEqual([]);
    const body = seed.find((i) => i.kind === "section")!.revisions[0].body as SectionBody;
    const section = submit(newItem(key, "section", "forces", topic.id), robot, { body }, at(4));
    const ready = approve(section, reviewer, { revision: 1 }, at(5));
    const course = live(edited, ready);
    expect(course.banks.at(-1)?.checks).toEqual(outline.checks);
    expect(course.associations.lessons.at(-1)?.sections).toEqual(outline.sections);
    expect(course.lessons[0].topicId).toBe(topic.id);
    expect(live(hideItem(edited, reviewer, { reason: "Incorrect" }, at(6)), ready).lessons).toEqual([]);
  });
});

describe("checkPlan", () => {
  it("accepts the model including checks placed by revision", () => {
    const plan = topicPlanSchema.parse(model.revisions[0].body);
    expect(checkPlan(plan, courseSettings.topics(entry.edition).find((t) => t.id === model.ref)!).filter((f) => f.level === "problem")).toEqual([]);
    expect(checkPlan(outline, topic)).toEqual([]);
  });
  it("preserves the model and previously published IDs even after a withdrawal", () => {
    const hidden = hideItem(approved, reviewer, { reason: "Incorrect" }, at(3));
    for (const item of [model, hidden]) {
      const context = checkContext(entry, [item], item.topicId, item.ref);
      expect(context.plan).toBeUndefined();
      const edited = topicPlanSchema.parse(item.revisions[0].body);
      const old = edited.sections[0].parts[0].id;
      edited.sections[0].parts[0].id = "renamed";
      expect(checkBody("plan", item.ref, edited, context).some((f) => f.message.includes(`published part ${old}`))).toBe(true);
    }
  });

  it("rejects question IDs claimed by another topic, even before its question is written", () => {
    const context = checkContext(entry, [approved], model.topicId, model.ref);
    const edited = topicPlanSchema.parse(model.revisions[0].body);
    edited.checks.quantities[0].question = "later";
    expect(checkBody("plan", model.ref, edited, context).some((f) => f.message.includes("question later"))).toBe(true);
  });

  it("checks IDs against page addresses and accepts a one-letter section in staff actions", () => {
    const edited = structuredClone(outline);
    edited.sections[0].parts[0].id = "end--point";
    expect(checkPlan(edited, topic).some((f) => f.message.includes("single hyphens"))).toBe(true);
    expect(actionSchema.safeParse({ action: "discard", course: key, topicId: topic.id, kind: "section", ref: "a", version: 1 }).success).toBe(true);
  });

  it("reports independent problems together", () => {
    const p = structuredClone(outline);
    p.points[0].summary = "Different";
    p.points.pop();
    p.sections[0].points.pop();
    p.sections[0].parts = [{ id: "diagrams", title: "Calculate one force. Then add them." }, { id: "forces", title: "Sum" }];
    p.skills[0].section = "absent";
    delete p.checks.forces[0].part;
    p.reserves = {};
    const found = checkPlan(p, topic, outline).map((f) => f.message).join(" ");
    for (const word of ["Copy", "Include", "covers", "taken", "one idea", "only once", "Choose a section", "part or block", "reserve", "published part"]) expect(found).toContain(word);
  });
});
