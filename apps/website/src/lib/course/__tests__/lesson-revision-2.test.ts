// Phase 7.5.3: revision 2 of the 2.1 lesson, written to answer audit findings
// A09 and A18. These check what changed, that nothing else did, and that the
// numbers in the new text are right. They can't check that the physics is
// taught well: that is the reviewer's job, and nothing here is an approval.
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { seedCourse } from "../content/__tests__/helpers";
import { checkSection, problems, type CheckContext } from "../content/checks";
import { diffBodies } from "../content/diff";
import { bodySchema } from "../content/schema";
import { seedItems } from "../content/seeds";
import type { SectionBody } from "../content/types";
import { lessonHistory, lessonRevisions } from "../lessons";
import type { LessonBlock, LessonRevision, LessonRevisionSection } from "../lessons/types";
import { questionBanks } from "../questions";
import { GLOSSARY_SLUGS } from "@/lib/physics9702/rehearsal/content";
import { entry, KEY } from "./fixtures";

vi.mock("server-only", () => ({}));

const [first, second] = lessonHistory(KEY) as [LessonRevision, LessonRevision];
const section = (lesson: LessonRevision, id: string) => lesson.sections.find((s) => s.id === id) as LessonRevisionSection;
const block = (lesson: LessonRevision, sectionId: string, id: string) => section(lesson, sectionId).blocks.find((b) => b.id === id) as LessonBlock;
const steps = (lesson: LessonRevision, sectionId: string, id: string) => block(lesson, sectionId, id) as Extract<LessonBlock, { kind: "steps" }>;
const words = (value: unknown): string => (typeof value === "string" ? value : value && typeof value === "object" ? Object.values(value).map(words).join("\n") : "");
const seeds = seedItems(KEY);
const item = (ref: string) => seeds.find((i) => i.kind === "section" && i.ref === ref)!;
const bank = questionBanks(KEY)[0];
/** What the staff checks are given: the lesson as it is now, with every question that links into it. */
const context: CheckContext = {
  points: entry.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === "2.1")!.points.map((p) => p.id),
  skills: bank.skills,
  misconceptions: bank.misconceptions,
  sections: second.sections.map((s) => ({ id: s.id, blocks: s.blocks.flatMap((b) => (b.id ? [b.id] : [])) })),
  prompts: [],
  glossary: GLOSSARY_SLUGS,
  linked: bank.questions.map((q) => ({ section: q.explain.section, block: q.explain.block, question: q.id })),
};

describe("the history of the 2.1 lesson in code", () => {
  it("keeps revision 1 exactly as it was", () => {
    expect(first.revision).toBe(1);
    // The text a reviewer may already have read. Changing it means writing a new revision, never editing this one.
    expect(createHash("sha256").update(JSON.stringify(first)).digest("hex").slice(0, 16)).toBe("9adeb89cedd1d88e");
  });

  it("is still a draft, and is no longer the newest: a later one is served in its place", () => {
    expect(lessonRevisions(KEY).map((l) => l.revision)).toEqual([4]);
    expect(second.revision).toBe(2);
    expect(second.review.status).toBe("unverified");
    expect(second.sections.map((s) => s.id)).toEqual(first.sections.map((s) => s.id));
  });

  it("changes only what it says it changes", () => {
    expect(Object.keys(second.changes ?? {}).sort()).toEqual(["equations", "free-fall", "motion-graphs", "quantities"]);
    expect(section(second, "projectiles")).toEqual(section(first, "projectiles"));
    // The first section's own text is untouched: only the opening question, which is stored with it, changed.
    expect(section(second, "quantities")).toEqual(section(first, "quantities"));
    expect(second.opening).not.toBe(first.opening);
    for (const id of ["motion-graphs", "equations", "free-fall"]) expect(section(second, id), id).not.toEqual(section(first, id));
  });

  it("removes no block a question or a syllabus point links to", () => {
    for (const { id, blocks } of first.sections) {
      const kept = new Set(section(second, id).blocks.map((b) => b.id));
      for (const b of blocks) if (b.id) expect(kept.has(b.id), `${id}/${b.id}`).toBe(true);
    }
    for (const q of bank.questions) expect(block(second, q.explain.section, q.explain.block), q.id).toBeDefined();
    for (const [id, checks] of Object.entries(bank.checks)) for (const c of checks) if (c.after) expect(block(second, id, c.after), c.question).toBeDefined();
  });

  it("gives each changed section a second revision that waits for a reviewer, with a note saying what changed", () => {
    for (const ref of ["quantities", "motion-graphs", "equations", "free-fall"]) {
      const { revisions, review, approvals } = item(ref);
      // Revision 3 came later and is checked in lesson-revision-3.test.ts. These two are as they were.
      expect(revisions.slice(0, 2).map((r) => r.revision), ref).toEqual([1, 2]);
      expect(revisions.every((r) => r.origin === "code"), ref).toBe(true);
      expect(revisions[0].note, ref).toBe("");
      expect(revisions[1].note.length, ref).toBeGreaterThan(40);
      expect(review?.status, ref).toBe("waiting");
      expect(approvals, ref).toEqual([]);
    }
    // Lesson revision 2 left the last section alone, so it added nothing to that section's history.
    expect(item("projectiles").revisions[0].body).toEqual({ blocks: section(first, "projectiles").blocks, quick: section(first, "projectiles").quick });
  });

  it("has been followed by a later draft in the pilot, and nothing is shown once drafts are off", () => {
    const shown = seedCourse(KEY).lessons[0];
    // Each section counts its own revisions. Lesson revision 4 touched only motion graphs, and the last section skipped revision 2.
    expect(shown.sections.map((s) => [s.id, s.revision])).toEqual([
      ["quantities", 3],
      ["motion-graphs", 4],
      ["equations", 3],
      ["free-fall", 3],
      ["projectiles", 2],
    ]);
    expect(shown.review.status).toBe("unverified");
    expect(shown.opening).toBe(second.opening);
    expect(seedCourse(KEY, { drafts: false }).lessons).toEqual([]);
  });

  it("passes the same checks as any other draft", () => {
    for (const ref of ["quantities", "motion-graphs", "equations", "free-fall"]) {
      const body = item(ref).revisions[1].body as SectionBody;
      expect(bodySchema("section").safeParse(body).success, ref).toBe(true);
      expect(problems(checkSection(ref, body, context)), ref).toEqual([]);
    }
  });

  it("shows a reviewer the change as a difference from revision 1", () => {
    const labels = (ref: string) => diffBodies(item(ref).revisions[0].body, item(ref).revisions[1].body).map((d) => `${d.change}: ${d.label}`);
    expect(labels("equations")).toEqual(
      expect.arrayContaining(["added: Where the equations come from, to write first", "added: Where the equations come from, what to check"]),
    );
    expect(labels("quantities")).toEqual([expect.stringContaining("Opening")]);
  });
});

describe("audit A18: two explanations said more than the physics does", () => {
  it("no longer asks whether a reversing car is getting further from its start", () => {
    expect(first.opening).toContain("still getting further from where it started");
    expect(second.opening).not.toContain("still getting further");
    expect(second.opening).toContain("getting nearer to where it started, or further from it");
    expect(second.opening).toContain("behind that point");
  });

  it("says the car first travels back towards its start, and may pass it", () => {
    const md = words(block(second, "motion-graphs", "reading-velocity-graphs"));
    expect(md).toContain("back towards");
    expect(md).toContain("passes that point");
    expect(md).toContain("doesn’t tell you which side of the start");
  });

  it("contrasts two positions that share one negative velocity, with numbers that agree", () => {
    const md = words(block(second, "motion-graphs", "reading-velocity-graphs"));
    // 8 m in front, then a steady -2 m/s.
    const after = (seconds: number) => 8 - 2 * seconds;
    expect(after(1)).toBe(6);
    expect(after(7)).toBe(-6);
    // One row of the table has the same velocity twice. The next has the two displacements.
    expect(md).toContain("| After reversing for | 1 s | 7 s |");
    expect(md).toContain(String.raw`| Velocity | $-2\ \text{m s}^{-1}$ | $-2\ \text{m s}^{-1}$ |`);
    expect(md).toContain(String.raw`| Displacement | $+6\ \text{m}$ | $-6\ \text{m}$ |`);
    expect(md).toContain("| The car is | In front of the start, getting nearer | Behind the start, getting further away |");
    expect(section(second, "motion-graphs").quick.points.join("\n")).toContain("not which side of the start");
  });

  it("explains the top of the flight from the weight that still acts, not from a ball that would hang", () => {
    const before = words(block(first, "free-fall", "top-of-the-flight"));
    const now = words(block(second, "free-fall", "top-of-the-flight"));
    expect(before).toContain("would hang there");
    expect(now).not.toContain("would hang");
    expect(now).toContain("its weight still acts on it");
    expect(now).toContain("zero at one instant tells you nothing about the acceleration");
    // A sustained zero, not an instantaneous one.
    expect(now).toContain("were zero and stayed zero");
    expect(section(second, "free-fall").quick.trap).toContain("weight still acts");
  });
});

describe("audit A09: derive, describe and represent can't be shown by choosing", () => {
  const tasks = [
    ["2.1.2", "motion-graphs", "sketch-a-motion"],
    ["2.1.6", "equations", "deriving-the-equations"],
    ["2.1.8", "free-fall", "finding-g"],
  ] as const;

  it("asks for something on paper first, with worked steps and a short self-check", () => {
    for (const [point, sectionId, id] of tasks) {
      const b = steps(second, sectionId, id);
      expect(b.kind, point).toBe("steps");
      expect(b.write?.prompt.length, point).toBeGreaterThan(80);
      expect(b.write?.check.length, point).toBeGreaterThanOrEqual(4);
      expect(b.write?.check.length, point).toBeLessThanOrEqual(5);
      expect(b.steps.length, point).toBeGreaterThanOrEqual(4);
    }
  });

  it("is the block the edition names for that point, and no first draft had one", () => {
    const plan = entry.associations.lessons.find((l) => l.topicId === "2.1")!;
    for (const [point, sectionId, id] of tasks) {
      expect(plan.evidence![point]).toMatchObject({ section: sectionId, write: id });
      const old = section(first, sectionId).blocks.find((b) => b.id === id);
      expect(old && "write" in old && old.write, point).toBeFalsy();
    }
    expect(Object.values(plan.evidence!).filter((e) => e.write)).toHaveLength(3);
  });

  it("2.1.2: asks for a labelled sketch with a rest and a reversal, and the worked numbers follow from the motion", () => {
    const b = steps(second, "motion-graphs", "sketch-a-motion");
    expect(b.write!.prompt).toContain("Label each axis");
    expect(b.write!.prompt).toContain("**at rest**");
    expect(b.write!.prompt).toContain("**reverses**");
    // Leaves at +3 m/s, stops for an instant at 2 s, back at 4 s.
    const u = 3;
    const a = -u / 2;
    const v = (t: number) => u + a * t;
    const s = (t: number) => u * t + 0.5 * a * t * t;
    expect([a, v(2), v(4), s(2), s(4)]).toEqual([-1.5, 0, -3, 3, 0]);
    const text = words(b);
    for (const said of ["-1.5\\ \\text{m s}^{-2}", "crosses the time axis at 2 s", "rises to 3 m at 2 s", "6 m at 4 s"]) expect(text, said).toContain(said);
    expect(section(second, "motion-graphs").quick.points.join("\n")).toContain("To sketch a motion");
  });

  it("2.1.6: asks the student to remove t from the definitions, and covers a = 0", () => {
    const b = steps(second, "equations", "deriving-the-equations");
    expect(b.write!.prompt).toContain("remove $t$");
    expect(b.write!.prompt).toContain("$a = 0$");
    expect(b.steps.map((s) => s.title)).toEqual([
      "Use the definition of acceleration",
      "Use the definition of velocity",
      "Replace v",
      "Remove t",
      "When the acceleration is zero",
    ]);
    expect(b.steps[3].md).toContain("needs $a \\neq 0$");
    expect(b.steps[4].md).toContain("$v = u$ and $s = ut$");
    // The route that never divides by a: (v - u)(v + u) = at x 2s/t.
    for (const [u, a, t] of [
      [3, 2, 4],
      [5, 0, 7],
      [-2, -1.5, 6],
    ]) {
      const v = u + a * t;
      const s = 0.5 * (u + v) * t;
      expect((v - u) * (v + u), `${u}, ${a}, ${t}`).toBeCloseTo(a * t * ((2 * s) / t), 9);
      expect(v * v, `${u}, ${a}, ${t}`).toBeCloseTo(u * u + 2 * a * s, 9);
    }
  });

  it("2.1.8: hides the method until the student has described it", () => {
    const blocks = section(second, "free-fall").blocks;
    const at = blocks.findIndex((b) => b.id === "finding-g");
    const before = words(blocks.slice(0, at).filter((b) => b.id === "measuring-g" || b.id === "apparatus"));
    // What the task asks for is no longer given away above it.
    for (const given of ["starts", "stops the timer", "bottom of the ball", "eye level", "mean"]) expect(before, given).not.toContain(given);
    const b = steps(second, "free-fall", "finding-g");
    for (const asked of ["what starts the timer and what stops it", "which distance $h$ is", "what you repeat", "what graph you plot", "same on every drop"]) {
      expect(b.write!.prompt, asked).toContain(asked);
    }
    const shown = words(b.steps);
    for (const said of ["starts the timer", "stops the timer", "from the bottom of the ball to the trapdoor", "at least six heights", "$h$ against $t^2$", "$g = 2 \\times \\text{gradient}$", "comes out too small"]) {
      expect(shown, said).toContain(said);
    }
    // Everything revision 1 taught about the method is still taught.
    expect(words(steps(first, "free-fall", "finding-g").steps.map((s) => s.title))).toBe("Measure\nRepeat\nPlot a straight line\nUse the gradient");
    expect(b.steps.map((s) => s.title)).toEqual(["Time the fall", "Measure", "Repeat", "Plot a straight line", "Use the gradient", "Judge an error that repeats"]);
  });

  it("is never marked: it isn't a question, a lesson check or anything a later day can count", () => {
    const ids = new Set<string>(tasks.map(([, , id]) => id));
    expect(bank.questions.some((q) => ids.has(q.id))).toBe(false);
    expect(Object.values(bank.checks).flat().some((c) => ids.has(c.question))).toBe(false);
    expect(Object.values(bank.reserves).some((id) => ids.has(id))).toBe(false);
    // A task has no answer field of any kind to mark.
    for (const [, sectionId, id] of tasks) expect(Object.keys(steps(second, sectionId, id).write!).sort()).toEqual(["check", "prompt"]);
  });
});

describe("links out of the lesson", () => {
  const links = (lesson: LessonRevision) => [...words(lesson).matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);

  it("are all glossary terms, in both revisions", () => {
    for (const lesson of [first, second]) {
      expect(links(lesson).length, `revision ${lesson.revision}`).toBeGreaterThan(5);
      for (const href of links(lesson)) expect(href, `revision ${lesson.revision}`).toMatch(/^glossary:[a-z-]+$/);
      expect(words(lesson)).not.toMatch(/https?:\/\//);
    }
  });

  it("each name a term the rehearsal's glossary has", () => {
    const known = new Set(GLOSSARY_SLUGS);
    for (const href of links(second)) expect(known.has(href.replace("glossary:", "")), href).toBe(true);
  });
});
