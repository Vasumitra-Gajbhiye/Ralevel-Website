import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { diffBodies } from "@/lib/course/content/diff";
import type { TopicPlan } from "@/lib/course/content/plan";
import { seedItems } from "@/lib/course/content/seeds";
import PlanView from "../PlanView";

const plan = seedItems("cambridge/physics/9702/2025-2027").find((i) => i.kind === "plan")!.revisions[0].body as TopicPlan;
const read = (body: TopicPlan) => renderToStaticMarkup(createElement(PlanView, { body })).split("<details")[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the plan a reviewer reads", () => {
  it("shows every section, part and skill in words, with the data folded away", () => {
    const words = read(plan);
    for (const s of plan.sections) expect(words).toContain(s.title);
    expect(words.match(/Question here:/g)).toHaveLength(Object.values(plan.checks).flat().length);
    expect(words).not.toContain("Not covered");
    expect(words).not.toContain("topicId");
  });

  it("points out a syllabus point no section covers", () => {
    const [{ id }] = plan.points;
    const sections = plan.sections.map((s) => ({ ...s, points: s.points.filter((p) => p !== id) }));
    expect(read({ ...plan, sections })).toContain("Not covered");
  });

  it("compares two plans piece by piece", () => {
    const [first, ...rest] = plan.sections;
    const after = { ...plan, sections: [{ ...first, title: "A new name" }, ...rest] };
    expect(diffBodies(plan, plan)).toEqual([]);
    expect(diffBodies(plan, after).map((f) => f.key)).toEqual(expect.arrayContaining([`section.${first.id}`]));
    expect(diffBodies(plan, after).every((f) => f.key !== "record")).toBe(true);
  });
});
