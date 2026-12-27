import { checkPlan } from "../plan-checks";
import { describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import { findEntry } from "../../registry";
import { courseSettings } from "../../settings";
import { buildLive, servedRevisions } from "../build";
import { topicPlanSchema, type TopicPlan } from "../plan";
import { newItem, seedItems } from "../seeds";
import { revisionOf, type Item, type SectionBody } from "../types";
import { approve, hideItem, submit } from "../workflow";
import { at, reviewer, robot } from "./helpers";

vi.mock("server-only", () => ({}));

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
  it("reports independent problems together", () => {
    const p = structuredClone(outline);
    p.points[0].summary = "Different";
    p.sections[0].points.pop();
    p.sections[0].parts = [{ id: "diagrams", title: "Calculate one force. Then add them." }, { id: "forces", title: "Sum" }];
    p.skills[0].section = "absent";
    delete p.checks.forces[0].part;
    p.reserves = {};
    const found = checkPlan(p, topic, outline).map((f) => f.message).join(" ");
    for (const word of ["Copy", "covers", "taken", "one idea", "only once", "Choose a section", "part or block", "reserve", "published part"]) expect(found).toContain(word);
  });
});
