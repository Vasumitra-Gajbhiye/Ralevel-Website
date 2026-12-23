// FLOW-02 and EDU-03 in the student experience audit: a section divided into
// parts, each a short page of its own, and a question to think about before the
// notes answer it. Drawn as plain markup, so what a
// student without scripts gets is what is checked here.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../MotionGraph", () => ({ default: ({ next }: { next?: ReactNode }) => createElement("div", { "data-graph": "" }, next) }));

import { lessonHistory } from "@/lib/course/lessons";
import { sectionPages } from "@/lib/course/lessons/pages";
import type { LessonBlock } from "@/lib/course/lessons/types";
import { FullSection, PageBody, QuickSectionBody } from "../LessonBlocks";

const [, second, third] = lessonHistory("cambridge/physics/9702/2025-2027");
const glossary = { href: "/glossary", terms: {} };
const blocks = (lesson: typeof third, id: string) => lesson.sections.find((s) => s.id === id)!.blocks;
const draw = (list: readonly LessonBlock[], props: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(FullSection, { id: "s", blocks: list, glossary, ...props }));
const text = (html: string) => html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const page = (id: string, props: Record<string, unknown> = {}) => {
  const section = third.sections.find((s) => sectionPages(s, "").some((p) => p.id === id))!;
  return renderToStaticMarkup(createElement(PageBody, { section: section.id, page: sectionPages(section, "").find((p) => p.id === id)!, glossary, ...props }));
};

describe("one page of a lesson", () => {
  it("puts every heading one level below the page's own", () => {
    const html = page("area-and-direction");
    expect(html).not.toMatch(/<h[1345]/);
    expect(html).toMatch(/<h2[^>]*><span[^>]*>Worked example<\/span>Starting backwards<\/h2>/);
  });

  it("holds its own blocks and nothing from the page before or after", () => {
    const html = page("area-and-direction");
    for (const id of ["turning-graph", "area-with-signs", "starting-backwards"]) expect(html, id).toContain(`<div id="${id}"`);
    for (const id of ["gradient-and-area", "tangents", "velocity-and-position"]) expect(html, id).not.toContain(`id="${id}"`);
  });

  it("ends by saying what it covered, and never that the student has learnt it", () => {
    for (const section of third.sections) {
      for (const { id, done } of sectionPages(section, "")) {
        const words = text(page(id));
        expect(words.match(/In short\./g) ?? [], id).toHaveLength(done ? 1 : 0);
        expect(words, id).not.toMatch(/well done|you(’ve| have) (learnt|finished|completed|mastered)|\d+\s*%/i);
      }
    }
  });

  it("draws a check straight after the block it follows", () => {
    const html = page("area-and-direction", { after: { "turning-graph": createElement("p", { "data-check": "robot" }, "robot check") } });
    const check = html.indexOf("data-check");
    expect(check).toBeGreaterThan(html.indexOf('id="turning-graph"'));
    for (const later of ['id="area-with-signs"', 'id="starting-backwards"']) expect(html.indexOf(later), later).toBeGreaterThan(check);
    expect(html.match(/data-check/g)).toHaveLength(1);
  });

  it("hands the graph what it sends a student on to", () => {
    const html = page("area-and-direction", { next: { "turning-graph": createElement("a", { href: "#check-p21-robot" }, "Try the robot graph") } });
    expect(html).toMatch(/<div data-graph=""><a href="#check-p21-robot">Try the robot graph<\/a><\/div>/);
  });
});

describe("a whole section, as staff review it", () => {
  const html = draw(blocks(third, "motion-graphs"));

  it("shows every page in order, each under its own heading", () => {
    const parts = [...html.matchAll(/<div id="([a-z-]+)" role="group" aria-labelledby="([a-z-]+)"/g)].map((m) => [m[1], m[2]]);
    expect(parts).toEqual(sectionPages(third.sections.find((s) => s.id === "motion-graphs")!, "").map(({ id }) => [id, `${id}-heading`]));
    expect(html.match(/<h3/g)).toHaveLength(parts.length);
    expect(text(html)).toContain("One graph and one question");
  });

  it("leaves a section written before parts at its old heading level", () => {
    const old = draw(blocks(second, "motion-graphs"));
    expect(old).not.toContain("<h4");
    expect(old).not.toContain('role="group"');
  });

  it("leaves a goal that has no ID out, without losing its blocks", () => {
    const loose = draw([{ kind: "goal", title: "Unnamed" }, { kind: "text", md: "Still here." }]);
    expect(text(loose)).toContain("Still here.");
    expect(loose).not.toContain("Unnamed");
  });
});

describe("a question to think about first", () => {
  const html = draw([{ kind: "ask", id: "q", prompt: "Which lands first?", answer: "They land together." }]);

  it("shows the question, and keeps its answer behind a control that works without scripts", () => {
    const [before, folded] = html.split("<details");
    expect(text(before)).toContain("Think first");
    expect(text(before)).toContain("Which lands first?");
    expect(text(before)).not.toContain("They land together.");
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    expect(text(folded)).toContain("Compare with the answer");
    expect(text(folded)).toContain("They land together.");
  });

  it("says it isn’t marked or saved, and has nothing to type or send", () => {
    expect(text(html)).toContain("This isn’t marked or saved.");
    expect(html).not.toMatch(/<(input|textarea|form|button)\b/);
  });

  it("never shows a revision 3 answer before its control", () => {
    for (const s of third.sections) {
      for (const b of s.blocks) {
        if (b.kind !== "ask") continue;
        const [before] = draw([b]).split("<details");
        const firstWords = text(renderToStaticMarkup(createElement(QuickSectionBody, { quick: { points: [b.answer], trap: "x", recall: { prompt: "x", answer: "x" } }, glossary }))).trim().slice(0, 24);
        expect(text(before), b.id).not.toContain(firstWords);
      }
    }
  });
});

describe("quick revision", () => {
  const quick = (id: string) => renderToStaticMarkup(createElement(QuickSectionBody, { quick: third.sections.find((s) => s.id === id)!.quick, glossary }));

  it("draws one figure with its caption, before the recall question", () => {
    const html = quick("motion-graphs");
    expect(html.match(/<figure/g)).toHaveLength(1);
    expect(html.indexOf("<figure")).toBeLessThan(html.indexOf("Recall."));
    expect(text(html)).toContain("One journey, drawn three ways.");
    expect(quick("quantities")).not.toContain("<figure");
  });

  it("reads the condition before the first equation", () => {
    const words = text(quick("equations"));
    expect(words.indexOf("Condition first:")).toBeGreaterThan(-1);
    expect(words.indexOf("Condition first:")).toBeLessThan(words.indexOf("v = u"));
  });
});
