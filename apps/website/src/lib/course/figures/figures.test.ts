import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { figureSourceSchema, type FigureSource } from "../content/figure";
import { newItem, seedItems } from "../content/seeds";
import { servedRevisions } from "../content/build";
import { approve, hideItem, submit } from "../content/workflow";
import { reviewer, robot } from "../content/__tests__/helpers";
import { courseSettings } from "../settings";
import { drawFigure, renderFigure, saveFigure } from "./index";
import { componentName, curveName, figurePart } from "./parts";
import { cleanFigure } from "./sanitize";
import { checkPicture, resolveFigure } from "./references";
import { checkSection } from "../content/checks";
import type { Item } from "../content/types";

vi.mock("server-only", () => ({}));
vi.mock("../content/store", () => ({
  changeItem: (target: { course: string; topicId: string; ref: string }, version: number, change: (item: Item) => Item) =>
    Promise.resolve(change(newItem(target.course, "figure", target.ref, target.topicId))),
}));

const course = courseSettings.key;
const question: FigureSource = {
  id: "q-rod", use: "question", subject: "Physics", recipe: "free-body diagram",
  point: "Find the force.", title: "A rod", desc: "A long rod runs across the middle of the drawing.",
  focus: "nothing", answer: ["24 N"], numbers: {},
  parts: [{ part: "rod", at: [40, 40], width: 560, height: 320 }],
};
const examples = JSON.parse(readFileSync("../../docs/plans/physics-interactive-notes-figures/parts.json", "utf8")) as { part: string }[];
const render = (part: unknown) => renderFigure({ ...question, parts: [figurePart.parse(part)] });

describe("kit vocabulary", () => {
  it("documents every registered part once", () => {
    const kinds = figurePart.options.flatMap((o) => "options" in o.shape.part ? o.shape.part.options : [...o.shape.part.values]);
    expect(examples.map((p) => p.part).sort()).toEqual(kinds.sort());
  });
  // Isolated marks need not fill the canvas or land on another object.
  it.each(examples)("outlines $part", (part) => {
    const { svg, findings } = render(part);
    expect(svg, JSON.stringify(findings)).toMatch(/<(path|circle) /);
    expect(svg).not.toMatch(/<script|\son\w+=|foreignObject|href|<label|<text|url\([^#]/i);
  });
  it.each(componentName.options)("draws %s", (kind) => {
    expect(render({ part: "comp", at: [200, 180], kind }).svg).toContain("<path");
  });
  it.each(curveName.options)("plots %s", (name) => {
    const { svg, findings } = render({ ...examples[0], y: [-100, 110], grid: undefined, curves: [{ name }] });
    expect(svg, JSON.stringify(findings)).toContain("<path");
  });
  it("derives style from use and returns an actual PNG", async () => {
    const { focus: _f, answer: _a, ...shared } = question;
    const notes = renderFigure({ ...shared, use: "notes", colours: {} });
    const plate = await drawFigure(question);
    expect(notes.svg).not.toEqual(plate.svg);
    expect(plate.findings).toEqual([]);
    expect(plate.png?.subarray(1, 4).toString()).toBe("PNG");
    expect(plate.svg).not.toContain(question.answer[0]);
  });
  it("checks the answer in labels and the alternative and warns for a tick", () => {
    const leak = renderFigure({ ...question, desc: question.desc + " 24 N", parts: [{ part: "text", at: [40, 60], label: "24 N" }] });
    expect(leak.findings.filter((f) => f.level === "problem" && f.message.startsWith("answer:"))).toHaveLength(2);
    const tick = render({ ...examples[0], xTicks: [[5, "24 N"]] });
    expect(tick.findings).toContainEqual(expect.objectContaining({ level: "warning", message: expect.stringContaining("axis") }));
  });
  it("rejects unknown commands, raw markup, styles and runaway geometry", () => {
    for (const extra of [
      { style: "desk" }, { svg: "<svg/>" }, { draw: "return 1" }, { title: "<script/>" },
      { parts: [{ part: "constructor" }] }, { parts: [{ part: "line", points: [[0, 0], [1e10, 1]] }] },
      { parts: [{ ...examples[0], grid: [1e-12, 1] }] }, { parts: [{ ...examples[0], curves: [{ name: "eval" }] }] },
      { parts: [{ ...examples[1], dash: '" onload="alert(1)' }] },
    ]) expect(figureSourceSchema.safeParse({ ...question, ...extra }).success).toBe(false);
  });
  it("bounds the combined marks and points before drawing", () => {
    const ruler = { part: "ruler", at: [40, 240], width: 540, from: 0, to: 80, every: 1, number: 2 };
    const plot = { ...examples[0], curves: Array(6).fill({ name: "decay" }) };
    for (const parts of [[ruler, ruler], [plot, plot, plot]]) {
      expect(figureSourceSchema.safeParse({ ...question, parts: parts.slice(0, 1) }).success).toBe(true);
      expect(figureSourceSchema.safeParse({ ...question, parts }).success).toBe(false);
    }
  });
  it("fails closed even on tampered storage", () => {
    const { svg } = renderFigure(question);
    for (const html of ["<script/>", "<foreignObject/>", '<g onclick="x"/>', '<g href="//elsewhere"/>',
      '<path fill="url(https://elsewhere)"/>', '<path clip-path="url(&#47;&#47;elsewhere)"/>']) {
      expect(() => cleanFigure(svg.replace("</svg>", html + "</svg>"))).toThrow();
    }
  });
});

describe("figure records", () => {
  it("leaves the drawings out of student course text without dropping other seeds", () => {
    expect(seedItems(course, { includeFigures: false })).toEqual(seedItems(course).filter((i) => i.kind !== "figure"));
  });
  it("keeps all seven redraws in review even in the pilot", () => {
    const seeds = seedItems(course).filter((i) => i.kind === "figure");
    expect(seeds).toHaveLength(7);
    for (const item of seeds) {
      expect(servedRevisions(item, true)).toEqual([]);
      const body = (item as Item<"figure">).revisions[0].body;
      expect(renderFigure(body.source)).toEqual({ svg: body.svg, findings: [] });
    }
  });
  it("blocks broken drafts, pins approval and honours withdrawal", async () => {
    const input = { actor: robot, course, topicId: "3.1", source: question };
    await expect(saveFigure({ ...input, source: { ...question, title: "24 N" } })).rejects.toMatchObject({ status: 422 });
    const draft = await saveFigure(input);
    expect(draft.draft?.body.sourceRevision).toBe(1);
    expect(draft.revisions).toEqual([]);
    const ref = { id: question.id, revision: 1 };
    const context = { figures: [draft] };
    expect(checkPicture(context, "picture", ref, "question")).toEqual([]);
    expect(checkPicture(context, "picture", ref, "notes")).toHaveLength(1);
    expect(checkPicture({ ...context, publishing: true }, "picture", ref, "question")).toHaveLength(1);
    const waiting = submit(draft, robot, { body: draft.draft!.body }, new Date()) as Item<"figure">;
    expect(resolveFigure(waiting, ref, false)).toBeUndefined();
    const live = approve(waiting, reviewer, { revision: 1 }, new Date()) as Item<"figure">;
    expect(resolveFigure(live, ref, false)).toEqual(draft.draft?.body);
    expect(resolveFigure(live, { ...ref, revision: 2 }, false)).toBeUndefined();
    const hidden = hideItem(live, reviewer, { reason: "Wrong scale" }, new Date()) as Item<"figure">;
    expect(resolveFigure(hidden, ref, false)).toBeUndefined();
  });
  it("checks the figures a step-through block names", () => {
    const stage = (title: string, id: string) => ({ title, explanation: "Look.", figure: { id, revision: 1 } });
    const body = {
      blocks: [{ kind: "interactive", widget: "step-through-figure", caption: "Steps.",
        settings: { stages: [stage("One", "p21-missing"), stage("Two", question.id)] } }],
      quick: { points: ["A point."], trap: "A trap.", recall: { prompt: "What?", answer: "That." } },
    } as unknown as Parameters<typeof checkSection>[1];
    const context = { figures: [], points: [], skills: [], misconceptions: [], sections: [], prompts: [], linked: [] };
    const fields = checkSection("a-section", body, context).filter((f) => f.message.startsWith("Figure ")).map((f) => f.field);
    expect(fields).toEqual(["blocks.0.settings.stages.0.figure", "blocks.0.settings.stages.1.figure"]);
  });
});
