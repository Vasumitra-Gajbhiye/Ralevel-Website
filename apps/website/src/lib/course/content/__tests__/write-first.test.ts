// Phase 7.5.3, audit A09: a steps block may carry a task to write first. These
// cover what staff can save, what the checks say, and what a reviewer sees.
import { describe, expect, it, vi } from "vitest";
import { cleanBody, normaliseDraft } from "@/components/course/staff/editor-model";
import { diffBodies } from "../diff";
import { bodySchema } from "../schema";
import { seedItems } from "../seeds";
import type { SectionBody } from "../types";

vi.mock("server-only", () => ({}));

const KEY = "cambridge/physics/9702/2025-2027" as const;
const equations = seedItems(KEY).find((i) => i.kind === "section" && i.ref === "equations")!;
const [before, after] = equations.revisions.map((r) => r.body as SectionBody);
const parse = (body: unknown) => bodySchema("section").safeParse(body);
type Steps = Extract<SectionBody["blocks"][number], { kind: "steps" }>;
const withTask = (change: (block: Steps) => unknown): SectionBody => ({
  ...after,
  blocks: after.blocks.map((b) => (b.kind === "steps" && b.write ? (change(b) as Steps) : b)),
});

describe("what staff can save", () => {
  it("accepts a steps block with or without a task", () => {
    expect(parse(before).success).toBe(true);
    expect(parse(after).success).toBe(true);
  });

  it("needs a prompt and at least one thing to check", () => {
    expect(parse(withTask((b) => ({ ...b, write: { prompt: "", check: ["x"] } }))).success).toBe(false);
    expect(parse(withTask((b) => ({ ...b, write: { prompt: "Derive it.", check: [] } }))).success).toBe(false);
    expect(parse(withTask((b) => ({ ...b, write: { prompt: "Derive it.", check: Array(9).fill("x") } }))).success).toBe(false);
  });

  it("has nowhere to put an answer to mark", () => {
    expect(parse(withTask((b) => ({ ...b, write: { ...b.write!, answer: "v = u + at" } }))).success).toBe(false);
    expect(parse(withTask((b) => ({ ...b, write: { ...b.write!, marks: 3 } }))).success).toBe(false);
  });

  it("is only for a steps block", () => {
    const onText = { ...after, blocks: after.blocks.map((b) => (b.kind === "text" ? { ...b, write: { prompt: "Write.", check: ["x"] } } : b)) };
    expect(parse(onText).success).toBe(false);
  });
});

describe("the staff editor", () => {
  it("reads a saved task back, and keeps one that is half written", () => {
    expect(normaliseDraft(after, "section")).toEqual(after);
    const half = normaliseDraft(withTask((b) => ({ ...b, write: { prompt: "Derive it." } })), "section") as SectionBody;
    const block = half.blocks.find((b) => b.kind === "steps" && b.write) as Steps;
    expect(block.write).toEqual({ prompt: "Derive it.", check: [""] });
  });

  it("sends the task with the block, and leaves a block without one alone", () => {
    expect(cleanBody(after)).toEqual(after);
    expect(JSON.stringify(cleanBody(before))).not.toContain('"write"');
  });
});

describe("what a reviewer sees", () => {
  it("shows the task and its checklist as added, next to the steps that changed", () => {
    const changes = diffBodies(before, after);
    const added = changes.filter((c) => c.change === "added").map((c) => c.label);
    expect(added).toContain("Where the equations come from, to write first");
    expect(added).toContain("Where the equations come from, what to check");
    expect(added).toContain("Where the equations come from, step 5");
    const task = changes.find((c) => c.label.endsWith("to write first"))!;
    expect(task.parts.map((p) => p.md).join(" ")).toContain("remove $t$");
  });

  it("shows a task taken away as removed", () => {
    const removed = diffBodies(after, before).filter((c) => c.change === "removed").map((c) => c.label);
    expect(removed).toEqual(expect.arrayContaining(["Where the equations come from, to write first", "Where the equations come from, what to check"]));
  });
});
