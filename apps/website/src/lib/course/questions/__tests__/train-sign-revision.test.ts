import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { seedItems } from "@/lib/course/content/seeds";
import { questionBanks } from "..";
import type { ChoiceQuestion } from "../types";

// EDU-02 in the student experience audit. The first revision gave a velocity and
// an acceleration “at one moment”, then reasoned about the velocity one and two
// seconds later. That only follows if the acceleration stays the same, which
// the question never said.

const COURSE = "cambridge/physics/9702/2025-2027";
const [bank] = questionBanks(COURSE);
const revisions = bank.questions.filter((q) => q.id === "p21-train-sign").sort((a, b) => a.revision - b.revision) as ChoiceQuestion[];
const [first, second] = revisions;
const everything = (q: ChoiceQuestion) => [q.prompt, q.hint, q.right, ...q.choices.map((c) => c.reply ?? ""), ...q.solution.map((s) => s.md)].join("\n");

describe("p21-train-sign, revision 2", () => {
  it("is the one students are asked now, with the first kept for sets that began on it", () => {
    expect(revisions.map((q) => q.revision)).toEqual([1, 2]);
    // The highest revision is the current one: bank.test.ts checks that a new set asks it.
    expect(Math.max(...revisions.map((q) => q.revision))).toBe(2);
    // Revision 1 is exactly as it was answered.
    expect(first.prompt).toContain("At one moment");
    expect(first.choices[0].reply).toContain("$-12.5$, then $-13$");
  });

  it("states the assumption its reasoning needs: a constant acceleration, for a stated time", () => {
    expect(second.prompt).not.toContain("At one moment");
    expect(second.prompt).toMatch(/For the next 2 s its acceleration is constant/);
    expect(second.prompt).toContain("during those 2 s");
  });

  it("never reasons about a later velocity without that assumption beside it", () => {
    for (const text of [second.choices[0].reply!, second.solution[1].md]) {
      expect(text).toMatch(/-12\.5/);
      expect(text).toMatch(/constant|stays at/);
    }
    expect(second.hint).toContain("constant");
    // -12 → -12.5 → -13 at -0.5 m/s² each second, within the 2 s the prompt gives.
    expect(-12 + -0.5 * 1).toBe(-12.5);
    expect(-12 + -0.5 * 2).toBe(-13);
    expect(everything(second)).not.toMatch(/-13\.5|after 3 s/);
  });

  it("keeps the right answer, the choices, the skill, the mix-up and what it links to", () => {
    expect(second.answer).toBe(first.answer);
    expect(second.choices.map((c) => [c.id, c.md, c.misconception])).toEqual(first.choices.map((c) => [c.id, c.md, c.misconception]));
    expect(second.choices.find((c) => c.id === second.answer)?.reply).toBeUndefined();
    for (const key of ["skill", "points", "difficulty", "marks", "explain", "format", "ordered"] as const) expect(second[key], key).toEqual(first[key]);
  });

  it("is a draft like the first, with nothing approved", () => {
    expect(second.review.status).toBe("unverified");
    expect(second.withdrawn).toBeUndefined();
  });

  it("goes to the reviewer with what it changed", () => {
    const item = seedItems(COURSE).find((i) => i.kind === "question" && i.ref === "p21-train-sign")!;
    expect(item.revisions.map((r) => r.revision)).toEqual([1, 2]);
    expect(item.revisions[1].note).toContain("EDU-02");
    expect(item.revisions[1].note).toContain("constant for 2 s");
    expect(item.review).toEqual({ revision: 2, status: "waiting" });
    expect(item.approvals).toEqual([]);
    // The note written for number questions' second revision isn't borrowed.
    expect(item.revisions[1].note).not.toContain("Marking only");
  });
});
