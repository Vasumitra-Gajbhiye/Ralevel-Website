// Phase 7.5.3: the question kept back for 2.1.3. The Phase 7 audit found the
// old one (the drone) was the lesson's own question mirrored, so getting it
// right on a later day showed memory of a method, not transfer.
import { describe, expect, it, vi } from "vitest";
import { regions, valuesAt } from "../../chart";
import { alike } from "../../content/alike";
import type { QuestionBody } from "../../content/types";
import { grade } from "../../practice/grade";
import { questionBanks } from "..";
import type { ChoiceQuestion, Question } from "../types";

vi.mock("server-only", () => ({}));

const bank = questionBanks("cambridge/physics/9702/2025-2027")[0];
const newest = (id: string) => bank.questions.filter((q) => q.id === id).sort((a, b) => b.revision - a.revision)[0];
const shuttle = newest("p21-shuttle") as ChoiceQuestion;
const body = (q: Question) => q as unknown as QuestionBody;

describe("the question kept back for areas on velocity–time graphs", () => {
  it("is the shuttle, and the drone is now ordinary practice", () => {
    expect(bank.reserves["signed-area"]).toBe("p21-shuttle");
    expect(Object.values(bank.reserves)).not.toContain("p21-drone");
    expect(newest("p21-drone").skill).toBe("signed-area");
    expect(shuttle).toMatchObject({ skill: "signed-area", points: ["2.1.3", "2.1.2"], revision: 1, review: { status: "unverified" } });
  });

  it("is never placed in the lesson", () => {
    expect(Object.values(bank.checks).flat().map((c) => c.question)).not.toContain("p21-shuttle");
  });

  it("has a flat part below the axis, which none of the idea's other graphs has", () => {
    const flatBelow = (q: Question) => {
      const points = q.chart?.points ?? [];
      return points.some((p, i) => i > 0 && p.y < 0 && points[i - 1].y === p.y && points[i - 1].t < p.t);
    };
    expect(flatBelow(shuttle)).toBe(true);
    const others = bank.questions.filter((q) => q.skill === "signed-area" && q.id !== "p21-shuttle");
    expect(others.length).toBeGreaterThanOrEqual(4);
    expect(others.filter(flatBelow)).toEqual([]);
  });

  it("looks like no other question in the bank, by the same test that caught the drone", () => {
    const seen = new Set<string>();
    for (const q of bank.questions) {
      if (q.id === "p21-shuttle" || seen.has(q.id)) continue;
      seen.add(q.id);
      expect(alike(body(newest(q.id)), body(shuttle)), q.id).toBeNull();
    }
    expect(alike(body(newest("p21-robot")), body(newest("p21-drone")))).toMatch(/mirrored/);
  });

  it("has an answer and replies that follow from the graph", () => {
    const chart = shuttle.chart!;
    // The line is straight between whole seconds, so the midpoint of each tenth of a second gives its area exactly.
    const displacementAt = (end: number) => {
      let sum = 0;
      for (let i = 0; i < end * 10; i++) sum += valuesAt(chart, (i + 0.5) / 10)[0] * 0.1;
      return sum;
    };
    expect(regions(chart).reduce((n, r) => n + r.area, 0)).toBeCloseTo(displacementAt(9), 6);
    expect(displacementAt(6)).toBeCloseTo(8, 6);
    expect(displacementAt(7)).toBeCloseTo(4, 6);
    expect(displacementAt(8)).toBeCloseTo(0, 6);
    expect(displacementAt(9)).toBeCloseTo(-4, 6);
    expect(valuesAt(chart, 7)).toEqual([-4]);
    expect(shuttle.choices.find((c) => c.id === shuttle.answer)!.md).toContain("passes its starting point at 8 s");
    expect(shuttle.right).toContain("8 m in front of its start");
  });

  it("marks only that choice right, and says why each other one is wrong", () => {
    for (const c of shuttle.choices) {
      expect(grade(shuttle, { choice: c.id }), c.id).toMatchObject({ valid: true, correct: c.id === shuttle.answer });
      if (c.id !== shuttle.answer) {
        expect(c.reply?.length, c.id).toBeGreaterThan(60);
        expect(bank.misconceptions.map((m) => m.id), c.id).toContain(c.misconception);
      }
    }
  });
});
