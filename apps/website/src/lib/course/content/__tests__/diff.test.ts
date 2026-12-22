import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { diffBodies, diffText } from "../diff";
import { seedItems } from "../seeds";
import type { QuestionBody, SectionBody } from "../types";

const items = seedItems("cambridge/physics/9702/2025-2027");
const bodyOf = <B>(ref: string) => structuredClone(items.find((i) => i.ref === ref)!.revisions[0].body) as B;

describe("diffText", () => {
  it("keeps maths whole, so half a formula is never shown", () => {
    const parts = diffText("The answer is $30 \\div 50$ here.", "The answer is $30 \\div 60$ here.");
    expect(parts).toEqual([
      { kind: "same", md: "The answer is" },
      { kind: "removed", md: "$30 \\div 50$" },
      { kind: "added", md: "$30 \\div 60$" },
      { kind: "same", md: "here." },
    ]);
  });

  it("puts tables and set-out maths on their own lines", () => {
    expect(diffText("Before\n\n$$a = 1$$", "Before\n\n$$a = 2$$")).toEqual([
      { kind: "same", md: "Before", block: true },
      { kind: "removed", md: "$$a = 1$$", block: true },
      { kind: "added", md: "$$a = 2$$", block: true },
    ]);
  });
});

describe("diffBodies", () => {
  it("finds nothing between a question and itself", () => {
    for (const item of items) expect(diffBodies(item.revisions[0].body, structuredClone(item.revisions[0].body))).toEqual([]);
  });

  it("shows only the changed parts of a corrected solution", () => {
    const before = bodyOf<QuestionBody>("p21-swimmer");
    const after = structuredClone(before);
    after.solution = [{ ...after.solution[0], md: "$50 - 20 = 30\\ \\text{m}$ from where they began." }, ...after.solution.slice(1)];
    expect(diffBodies(before, after).map((f) => [f.key, f.change])).toEqual([["solution.0", "changed"]]);
  });

  it("notices a changed right answer, tolerance and mix-up", () => {
    const choice = bodyOf<QuestionBody>("p21-swimmer");
    if (choice.format !== "choice") throw new Error("choice expected");
    const other = structuredClone(choice);
    other.answer = "a";
    expect(diffBodies(choice, other).map((f) => f.key)).toEqual(["answer"]);
    const number = items.map((i) => i.revisions[0].body as QuestionBody).find((b) => b.format === "number") as Extract<QuestionBody, { format: "number" }>;
    const looser = structuredClone(number);
    looser.answer.tolerance! *= 10;
    expect(diffBodies(number, looser).map((f) => f.key)).toEqual(["answer"]);
    // The change of marking rule itself is shown to the reviewer, in words.
    const [first, second] = items.find((i) => i.ref === "p21-cyclist-brakes")!.revisions.map((r) => r.body as QuestionBody);
    const changed = diffBodies(first, second);
    expect(changed.map((f) => f.key)).toEqual(["answer"]);
    expect(JSON.stringify(changed)).toMatch(/Old rule: anything within 0\.3/);
    expect(JSON.stringify(changed)).toMatch(/Worked out exactly/);
  });

  it("doesn't call untouched blocks changed when one is added above them", () => {
    const before = bodyOf<SectionBody>("motion-graphs");
    const after = structuredClone(before);
    after.blocks = [...after.blocks, { kind: "trap", title: "New", md: "Mind the sign." }];
    expect(diffBodies(before, after).map((f) => f.change)).toEqual(["added"]);
  });
});
