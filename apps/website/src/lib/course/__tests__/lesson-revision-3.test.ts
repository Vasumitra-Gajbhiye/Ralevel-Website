// Revision 3 of the 2.1 lesson, written to answer the student experience audit
// of December 2026 (FLOW-01, FLOW-02, FLOW-06, EDU-03). These check that it
// re-orders the lesson without losing anything a question, a syllabus point or
// an old link relies on, and that its new numbers are right. They can't check
// that the physics is taught well: that is the reviewer's job, and nothing
// here is an approval.
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { seedCourse } from "../content/__tests__/helpers";
import { checkSection, problems, type CheckContext } from "../content/checks";
import { diffBodies } from "../content/diff";
import { bodySchema } from "../content/schema";
import { seedItems } from "../content/seeds";
import type { SectionBody } from "../content/types";
import { lessonHistory, lessonRevisions } from "../lessons";
import { goalGroups, sectionGoals, type LessonBlock, type LessonRevision, type LessonRevisionSection } from "../lessons/types";
import { areaWorking, motion } from "../motion-graph";
import { questionBanks } from "../questions";
import { checkRefs, placeOf } from "../questions/placed";
import { GLOSSARY_SLUGS } from "@/lib/physics9702/rehearsal/content";
import { entry, KEY } from "./fixtures";

vi.mock("server-only", () => ({}));

const [first, second, third] = lessonHistory(KEY) as [LessonRevision, LessonRevision, LessonRevision];
const section = (lesson: LessonRevision, id: string) => lesson.sections.find((s) => s.id === id) as LessonRevisionSection;
const ids = (lesson: LessonRevision, id: string) => section(lesson, id).blocks.map((b) => b.id);
const at = (id: string, block: string) => ids(third, id).indexOf(block);
const words = (value: unknown): string => (typeof value === "string" ? value : value && typeof value === "object" ? Object.values(value).map(words).join("\n") : "");
const seeds = seedItems(KEY);
const item = (ref: string) => seeds.find((i) => i.kind === "section" && i.ref === ref)!;
const bank = questionBanks(KEY)[0];
const SECTIONS = ["quantities", "motion-graphs", "equations", "free-fall", "projectiles"];
// Revision 2 as it stood the day revision 3 was written, so a later edit to it can't pass unnoticed.
const SECOND_HASH = "05dadc7d63382cc1";
const context: CheckContext = {
  points: entry.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === "2.1")!.points.map((p) => p.id),
  skills: bank.skills,
  misconceptions: bank.misconceptions,
  sections: third.sections.map((s) => ({ id: s.id, blocks: s.blocks.flatMap((b) => (b.id ? [b.id] : [])) })),
  prompts: [],
  glossary: GLOSSARY_SLUGS,
  linked: bank.questions.map((q) => ({ section: q.explain.section, block: q.explain.block, question: q.id })),
};

describe("the third draft of the 2.1 lesson", () => {
  it("leaves revisions 1 and 2 exactly as they were", () => {
    expect([first.revision, second.revision, third.revision]).toEqual([1, 2, 3]);
    expect(createHash("sha256").update(JSON.stringify(first)).digest("hex").slice(0, 16)).toBe("9adeb89cedd1d88e");
    expect(createHash("sha256").update(JSON.stringify(second)).digest("hex").slice(0, 16)).toBe(SECOND_HASH);
  });

  it("is still a draft, and says what it changed in every section", () => {
    expect(third.review).toEqual({ status: "unverified", note: "Draft. Awaiting a Physics reviewer." });
    expect(third.sections.map((s) => s.id)).toEqual(SECTIONS);
    expect(third.opening).toBe(second.opening);
    expect(Object.keys(third.changes ?? {}).sort()).toEqual([...SECTIONS].sort());
    for (const ref of SECTIONS) {
      const { revisions, review, approvals } = item(ref);
      // Lesson revision 4 changed one sentence of motion graphs and is checked in lesson-revision-4.test.ts.
      const last = revisions.at(ref === "motion-graphs" ? -2 : -1)!;
      expect(last.origin, ref).toBe("code");
      expect(last.note, ref).toBe(third.changes![ref]);
      expect(last.note.length, ref).toBeGreaterThan(80);
      expect(review, ref).toEqual({ revision: revisions.length, status: "waiting" });
      expect(approvals, ref).toEqual([]);
    }
    // Each section counts its own drafts. The last one skipped lesson revision 2.
    expect(SECTIONS.map((ref) => item(ref).revisions.length)).toEqual([3, 4, 3, 3, 2]);
    expect(seedCourse(KEY, { drafts: false }).lessons).toEqual([]);
  });

  it("passes the same shape and content checks as any other draft", () => {
    for (const ref of SECTIONS) {
      const body = item(ref).revisions.at(-1)!.body as SectionBody;
      expect(bodySchema("section").safeParse(body).success, ref).toBe(true);
      expect(problems(checkSection(ref, body, context)), ref).toEqual([]);
    }
  });

  it("keeps every block a link, a question or a syllabus point relies on, in the same section", () => {
    for (const { id } of second.sections) {
      const kept = new Set(ids(third, id));
      for (const b of section(second, id).blocks) if (b.id) expect(kept.has(b.id), `${id}/${b.id}`).toBe(true);
    }
    for (const q of bank.questions) expect(ids(third, q.explain.section), q.id).toContain(q.explain.block);
    const plan = entry.associations.lessons.find((l) => l.topicId === "2.1")!;
    for (const [point, named] of Object.entries(plan.evidence!)) {
      for (const block of [named.explain, named.example, named.write]) if (block) expect(ids(third, named.section), `${point}: ${block}`).toContain(block);
    }
  });

  it("still says, in each linked block, what the link to it promises", () => {
    const said = (sectionId: string, block: string) => words(section(third, sectionId).blocks.find((b) => b.id === block));
    expect(said("motion-graphs", "reading-velocity-graphs")).toContain("the line’s height tells you which way the object is moving, not where it is");
    expect(said("motion-graphs", "gradient-and-area")).toContain("| Velocity–time | Acceleration | Displacement |");
    expect(said("motion-graphs", "area-with-signs")).toBe(words(section(first, "motion-graphs").blocks.find((b) => b.id === "area-with-signs")));
    expect(said("equations", "choosing-an-equation")).toContain("leaves out the quantity you don’t have and don’t want");
    expect(said("free-fall", "finding-g")).toContain("If every height is wrong by the same amount");
    expect(said("quantities", "negative-acceleration")).toContain("speeds up");
  });

  it("has the same worked examples, tasks to write first and interactive graph as revision 2, each once", () => {
    const of = (lesson: LessonRevision, test: (b: LessonBlock) => boolean) => lesson.sections.flatMap((s) => s.blocks.filter(test).map((b) => b.id));
    const example = (b: LessonBlock) => b.kind === "example";
    const write = (b: LessonBlock) => b.kind === "steps" && !!b.write;
    expect(of(third, example).sort()).toEqual(of(second, example).sort());
    expect(of(third, example)).toHaveLength(7);
    expect(of(third, write).sort()).toEqual(["deriving-the-equations", "finding-g", "sketch-a-motion"]);
    expect(of(third, (b) => b.kind === "motion-graph")).toEqual(["turning-graph"]);
    // The worked examples themselves are untouched.
    for (const s of second.sections) for (const b of s.blocks.filter(example)) expect(section(third, s.id).blocks.find((x) => x.id === b.id), b.id).toEqual(b);
  });

  it("links out only to glossary terms the rehearsal has, and never inside the page", () => {
    const links = [...words(third).matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(5);
    for (const href of links) {
      expect(href).toMatch(/^glossary:[a-z-]+$/);
      expect(GLOSSARY_SLUGS, href).toContain(href.replace("glossary:", ""));
    }
  });
});


describe("FLOW-02: each section is divided into parts a student can stop after", () => {
  it("starts every section with a part, and leaves nothing outside one", () => {
    for (const s of third.sections) {
      expect(s.blocks[0].kind, s.id).toBe("goal");
      const groups = goalGroups(s.blocks);
      expect(groups.every((g) => g.goal && g.blocks.length > 0), s.id).toBe(true);
      expect(groups.length, s.id).toBeGreaterThanOrEqual(2);
      expect(groups.length, s.id).toBeLessThanOrEqual(5);
    }
    expect(third.sections.map((s) => sectionGoals(s.blocks).length)).toEqual([2, 5, 2, 2, 3]);
  });

  it("says how big each part is in plain words, never in minutes, and what it covered without saying it was learnt", () => {
    for (const s of third.sections) {
      for (const b of s.blocks) {
        if (b.kind !== "goal") continue;
        expect(b.title.length, b.id).toBeLessThanOrEqual(48);
        expect(b.scope, b.id).toBeTruthy();
        expect(`${b.scope} ${b.done ?? ""}`, b.id).not.toMatch(/\bmin(ute)?s?\b|\d+\s*%|you (now )?(know|understand|have learnt|can)\b|well done|mastered/i);
      }
    }
    // Only the return to the opening question has nothing to sum up.
    const silent = third.sections.flatMap((s) => s.blocks.filter((b) => b.kind === "goal" && !b.done).map((b) => b.id));
    expect(silent).toEqual(["before-you-go"]);
  });

  it("gives every part, block and section an ID that is the only one of its kind on the page", () => {
    const all = [...third.sections.map((s) => s.id), ...third.sections.flatMap((s) => s.blocks.flatMap((b) => (b.id ? [b.id] : [])))];
    expect(new Set(all).size).toBe(all.length);
    // A check's own anchor and a heading's ID are made from these, so none may collide with them either.
    for (const id of all) expect(id).not.toMatch(/^check-|-heading$/);
  });

  it("is absent from revisions 1 and 2, which read as they always did", () => {
    for (const lesson of [first, second]) {
      for (const s of lesson.sections) {
        expect(sectionGoals(s.blocks), `${lesson.revision}/${s.id}`).toEqual([]);
        expect(goalGroups(s.blocks).map((g) => g.blocks.length), `${lesson.revision}/${s.id}`).toEqual([s.blocks.length]);
      }
    }
  });
});

describe("FLOW-01: the next attempt at signed area follows the graph", () => {
  const served = (lesson: LessonRevision, sectionRevision: number, sectionId: string) =>
    Object.fromEntries(bank.checks[sectionId].map((c) => [c.question, placeOf(c, sectionRevision, ids(lesson, sectionId))]));

  it("puts the robot straight after the graph, before anything else is taught", () => {
    expect(served(third, 3, "motion-graphs")["p21-robot"]).toBe("turning-graph");
    const order = ids(third, "motion-graphs");
    const graph = order.indexOf("turning-graph");
    expect(section(third, "motion-graphs").blocks[graph].kind).toBe("motion-graph");
    // Nothing but one sentence of text comes before the graph, and the position, gradient and sketch parts all come after.
    expect(order.slice(0, graph)).toEqual(["area-and-direction", "area-under-velocity"]);
    for (const later of ["velocity-and-position", "gradient-and-acceleration", "shapes-on-graphs", "sketch-a-motion", "tangents"]) {
      expect(order.indexOf(later), later).toBeGreaterThan(graph);
    }
    expect(bank.checks["motion-graphs"].find((c) => c.question === "p21-robot")!.invite).toBe("Try the robot graph");
  });

  it("leaves it where it was in revisions 1 and 2, so older notes are never rearranged", () => {
    expect(served(second, 2, "motion-graphs")["p21-robot"]).toBe("starting-backwards");
    expect(served(first, 1, "motion-graphs")["p21-robot"]).toBe("starting-backwards");
    expect(served(second, 2, "quantities")["p21-swimmer"]).toBeUndefined();
    expect(served(first, 1, "projectiles")["p21-kicked-ball"]).toBeUndefined();
    // A later edit that drops the graph's ID falls back, instead of losing the check.
    expect(placeOf({ after: "starting-backwards", from: { revision: 3, after: "turning-graph" } }, 4, ["starting-backwards"])).toBe("starting-backwards");
    expect(placeOf({ from: { revision: 3, after: "gone" } }, 4, ["x"])).toBeUndefined();
  });

  it("shows each of the eleven checks exactly once, inside a part, as the pilot serves the lesson", () => {
    const shown = seedCourse(KEY).lessons[0];
    const placed = shown.sections.flatMap((s) => bank.checks[s.id].map((c) => ({ id: c.question, at: placeOf(c, s.revision!, s.blocks.map((b) => b.id)) })));
    expect(placed).toHaveLength(11);
    expect(new Set(placed.map((p) => p.id)).size).toBe(11);
    expect(placed.map((p) => p.id).sort()).toEqual([...checkRefs(bank)].sort());
    // None is left to trail after the last part's place to stop.
    expect(placed.filter((p) => !p.at)).toEqual([]);
  });

  it("keeps the question for a later day out of the lesson", () => {
    expect(bank.reserves["signed-area"]).toBe("p21-shuttle");
    expect(checkRefs(bank)).not.toContain("p21-shuttle");
    expect(checkRefs(bank).filter((id) => id === "p21-robot")).toHaveLength(1);
    // Matching a journey to its graph is a different skill and stays a separate check.
    expect(served(third, 3, "motion-graphs")["p21-robot-route"]).toBe("distance-and-speed-graphs");
  });

  it("offers the sums behind 9 m and 1 m, worked out from the graph itself", () => {
    const block = section(third, "motion-graphs").blocks.find((b) => b.kind === "motion-graph");
    if (block?.kind !== "motion-graph") throw new Error("no graph");
    expect(block.prediction.working).toBe("Where did 9 and 1 come from?");
    expect(block.graph).toEqual({ start: 6, end: -2, duration: 4 });
    expect(areaWorking(block.graph)).toEqual({
      areas: ["0 to 3 s: ½ × 3 s × 6 m s⁻¹ = 9 m", "3 to 4 s: ½ × 1 s × (−2 m s⁻¹) = −1 m"],
      totals: ["Displacement adds them with their signs: 9 − 1 = 8 m", "Distance adds their sizes: 9 + 1 = 10 m"],
    });
    // Everything else about the graph is what revision 2 had.
    const { working: _new, ...prediction } = block.prediction;
    const before = section(second, "motion-graphs").blocks.find((b) => b.kind === "motion-graph");
    expect({ ...block, id: undefined, prediction }).toEqual({ ...before, id: undefined });
  });
});

describe("the sums a graph's areas come from", () => {
  it("agree with the graph's own totals for a line that crosses the axis either way", () => {
    for (const graph of [
      { start: 6, end: -2, duration: 4 },
      { start: -3, end: 6, duration: 6 },
      { start: 4, end: -2, duration: 6 },
    ]) {
      const m = motion(graph);
      const { areas, totals } = areaWorking(graph);
      expect(areas).toHaveLength(2);
      expect(totals[0]).toContain(`= ${String(m.displacement).replace("-", "−")} m`);
      expect(totals[1]).toContain(`= ${m.distance} m`);
    }
    expect(areaWorking({ start: -3, end: 6, duration: 6 })).toEqual({
      areas: ["0 to 2 s: ½ × 2 s × (−3 m s⁻¹) = −3 m", "2 to 6 s: ½ × 4 s × 6 m s⁻¹ = 12 m"],
      totals: ["Displacement adds them with their signs: −3 + 12 = 9 m", "Distance adds their sizes: 3 + 12 = 15 m"],
    });
  });

  it("is one area when nothing crosses the axis, and says which side it is on", () => {
    expect(areaWorking({ start: 6, end: 0, duration: 4 })).toEqual({
      areas: ["0 to 4 s: ½ × 4 s × 6 m s⁻¹ = 12 m"],
      totals: ["None of it is below the axis. Displacement and distance are both 12 m."],
    });
    expect(areaWorking({ start: 4, end: 4, duration: 4 }).areas).toEqual(["0 to 4 s: 4 s × 4 m s⁻¹ = 16 m"]);
    expect(areaWorking({ start: 2, end: 6, duration: 4 }).areas).toEqual(["0 to 4 s: ½ × (2 + 6) m s⁻¹ × 4 s = 16 m"]);
    expect(areaWorking({ start: -2, end: -6, duration: 4 })).toEqual({
      areas: ["0 to 4 s: ½ × (−2 − 6) m s⁻¹ × 4 s = −16 m"],
      totals: ["All of it is below the axis. Displacement = −16 m. Distance = 16 m."],
    });
  });

  it("marks a rounded value instead of claiming it is exact", () => {
    const { areas } = areaWorking({ start: 5, end: -2, duration: 4 });
    expect(areas[0]).toContain("≈");
  });
});

describe("EDU-03: a part asks before it tells", () => {
  it("puts each question to think about before the block that answers it", () => {
    for (const [sectionId, ask, answer] of [
      ["quantities", "the-walk", "distance-and-displacement"],
      ["motion-graphs", "reversing-car", "reading-velocity-graphs"],
      ["equations", "which-is-missing", "choosing-an-equation"],
      ["free-fall", "at-the-top", "top-of-the-flight"],
      ["projectiles", "which-lands-first", "separate-directions"],
    ] as const) {
      expect(at(sectionId, ask), ask).toBeGreaterThan(-1);
      expect(at(sectionId, ask), ask).toBeLessThan(at(sectionId, answer));
      expect(section(third, sectionId).blocks[at(sectionId, ask)].kind, ask).toBe("ask");
    }
    // The table two blocks down is no longer answered by a figure caption or a heading above the question.
    expect(at("quantities", "the-walk")).toBe(1);
    expect(at("projectiles", "which-lands-first")).toBe(1);
  });

  it("has numbers in those questions that follow from what they describe", () => {
    const text = (sectionId: string, id: string) => words(section(third, sectionId).blocks.find((b) => b.id === id));
    expect([12 + 4, 12 - 4]).toEqual([16, 8]);
    expect(text("quantities", "the-walk")).toContain("$12 + 4 = 16\\ \\text{m}$");
    expect(text("quantities", "the-walk")).toContain("$12 - 4 = 8\\ \\text{m}$");
    // 8 m in front, then a steady 2 m/s backwards.
    expect([8 - 2 * 1, 8 - 2 * 7, 2 * 7]).toEqual([6, -6, 14]);
    for (const said of ["come back 2 m", "6 m **in front**", "come back 14 m", "6 m **behind**"]) expect(text("motion-graphs", "reversing-car"), said).toContain(said);
    // The first graph's gradient.
    expect((-2 - 6) / 4).toBe(-2);
    expect(motion({ start: 6, end: -2, duration: 4 }).zeroAt).toBe(3);
    expect(text("motion-graphs", "gradient-and-area")).toContain("-2\\ \\text{m s}^{-2}");
    expect(text("motion-graphs", "gradient-and-area")).toContain("stops for an instant at 3 s");
  });

  it("teaches the time to fall before the worked example that uses components", () => {
    expect(at("projectiles", "time-to-fall")).toBeLessThan(at("projectiles", "off-the-table"));
    expect(at("projectiles", "off-the-table")).toBeLessThan(at("projectiles", "launched-at-an-angle"));
  });

  it("shows the four equations once in the notes, in the table that chooses one, after their condition", () => {
    const blocks = section(third, "equations").blocks;
    expect(blocks.some((b) => b.kind === "formula")).toBe(false);
    expect(at("equations", "when-they-apply")).toBe(1);
    expect(at("equations", "when-they-apply")).toBeLessThan(at("equations", "choosing-an-equation"));
    const chooser = words(blocks[at("equations", "choosing-an-equation")]);
    for (const eq of ["$v = u + at$", "$s = \\tfrac{1}{2}(u + v)t$", "$s = ut + \\tfrac{1}{2}at^2$", "$v^2 = u^2 + 2as$"]) expect(chooser, eq).toContain(eq);
    expect(words(blocks[at("equations", "when-they-apply")])).toContain("only when the acceleration is [constant]");
  });

  it("splits the three averages without changing them", () => {
    const tex = (id: string) => words(section(third, "quantities").blocks.find((b) => b.id === id));
    expect(tex("average-speed-and-velocity")).toContain(String.raw`\text{average speed} &= \frac{d}{\Delta t}`);
    expect(tex("average-speed-and-velocity")).toContain(String.raw`\text{average velocity} &= \frac{\Delta s}{\Delta t}`);
    expect(tex("acceleration-defined")).toContain(String.raw`a = \frac{\Delta v}{\Delta t}`);
    expect(section(third, "quantities").blocks.filter((b) => b.kind === "formula")).toHaveLength(2);
  });

  it("sets the experiment out in three parts, and leaves its steps and checklist alone", () => {
    const steps = (lesson: LessonRevision) => section(lesson, "free-fall").blocks.find((b) => b.id === "finding-g") as Extract<LessonBlock, { kind: "steps" }>;
    expect(steps(third).steps).toEqual(steps(second).steps);
    expect(steps(third).write!.check).toEqual(steps(second).write!.check);
    for (const asked of ["what starts the timer and what stops it", "which distance $h$ is", "what you repeat", "what graph you plot", "same on every drop"]) {
      expect(steps(third).write!.prompt, asked).toContain(asked);
    }
    expect(steps(third).write!.prompt.match(/^\d\. \*\*/gm)).toHaveLength(3);
  });

  it("ends by returning to the question the lesson opened with", () => {
    const last = third.sections.at(-1)!.blocks.at(-1)!;
    expect(last).toMatchObject({ kind: "ask", id: "the-opening-question" });
    expect(third.opening).toContain("reverse");
    expect(words(last)).toContain("only once its displacement is negative");
  });
});

describe("FLOW-06: quick revision", () => {
  it("puts the condition before the equations it limits", () => {
    for (const id of ["equations", "projectiles"]) {
      const { points } = section(third, id).quick;
      expect(points[0], id).toMatch(/^\*\*Condition first:\*\*/);
      expect(points.length, id).toBe(section(second, id).quick.points.length);
      // Nothing else in the list changed.
      expect(points.slice(1), id).toEqual(section(second, id).quick.points.filter((p) => p !== section(second, id).quick.points.at(-1)));
    }
  });

  it("has one figure where the idea is a picture, and none that answers its own recall question", () => {
    expect(SECTIONS.map((id) => section(third, id).quick.figure?.figure)).toEqual([undefined, "three-graphs", "area-split", undefined, "launch"]);
    for (const id of SECTIONS) {
      const { figure, recall } = section(third, id).quick;
      if (!figure) continue;
      const numbers = [...recall.answer.matchAll(/\d+(?:\.\d+)?\\ \\text\{[^}]+\}/g)].map((m) => m[0]);
      for (const n of numbers) expect(figure.caption, `${id}: ${n}`).not.toContain(n);
      expect(recall).toEqual(section(second, id).quick.recall);
    }
  });

  it("shows a reviewer the change to quick revision as a difference", () => {
    const labels = diffBodies(item("equations").revisions.at(-2)!.body, item("equations").revisions.at(-1)!.body).map((d) => `${d.change}: ${d.label}`);
    expect(labels).toEqual(expect.arrayContaining(["added: Quick revision, figure", "added: Part of the section: Choose an equation and solve", "added: Think first"]));
  });
});
