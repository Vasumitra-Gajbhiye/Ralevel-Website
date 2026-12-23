// FLOW-02 and EDU-03 in the student experience audit: a section divided into
// parts, each with a heading, a place to stop and a way on, and a question to
// think about before the notes answer it. Drawn as plain markup, so what a
// student without scripts gets is what is checked here.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../MotionGraph", () => ({ default: ({ next }: { next?: ReactNode }) => createElement("div", { "data-graph": "" }, next) }));

import { lessonHistory } from "@/lib/course/lessons";
import type { LessonBlock } from "@/lib/course/lessons/types";
import { FullSection, QuickSectionBody } from "../LessonBlocks";

const [, second, third] = lessonHistory("cambridge/physics/9702/2025-2027");
const glossary = { href: "/glossary", terms: {} };
const blocks = (lesson: typeof third, id: string) => lesson.sections.find((s) => s.id === id)!.blocks;
const draw = (list: readonly LessonBlock[], props: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(FullSection, { id: "s", blocks: list, glossary, ...props }));
const text = (html: string) => html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("a section divided into parts", () => {
  const html = draw(blocks(third, "motion-graphs"), { nextSection: { id: "equations", title: "Equations for uniform acceleration" } });

  it("gives each part a heading that can be linked to and focused, with its size in plain words", () => {
    const parts = [...html.matchAll(/<div id="([a-z-]+)" role="group" aria-labelledby="([a-z-]+)"/g)].map((m) => [m[1], m[2]]);
    expect(parts).toEqual([
      ["area-and-direction", "area-and-direction-heading"],
      ["velocity-and-position", "velocity-and-position-heading"],
      ["gradient-and-acceleration", "gradient-and-acceleration-heading"],
      ["one-journey-three-graphs", "one-journey-three-graphs-heading"],
      ["curves-and-tangents", "curves-and-tangents-heading"],
    ]);
    expect(html).toMatch(/<h3 id="area-and-direction-heading" tabindex="-1"[^>]*>Area when the direction changes<\/h3>/);
    expect(text(html)).toContain("One graph and one question");
  });

  it("puts every heading inside a part one level below the part’s own", () => {
    expect(html.match(/<h3/g)).toHaveLength(5);
    expect(html).toMatch(/<h4[^>]*>(<svg[^>]*>.*?<\/svg>)?Distance or displacement\?<\/h4>/);
    expect(html).toMatch(/<h4[^>]*><span[^>]*>Worked example<\/span>Starting backwards<\/h4>/);
    // Written before parts: the same blocks keep their old level.
    const old = draw(blocks(second, "motion-graphs"));
    expect(old).not.toContain("<h4");
    expect(old).not.toContain('role="group"');
  });

  it("ends each part by saying what it covered, with the next part and leave to stop", () => {
    const ends = text(html).match(/This part covered\./g);
    expect(ends).toHaveLength(5);
    expect(html).toContain('href="#velocity-and-position"');
    expect(text(html)).toContain("Next part: Moving backwards isn’t being behind");
    expect(text(html)).toContain("Or stop here. Sections brings you back to this part.");
    // The last part hands on to the next section.
    expect(html).toContain('href="#equations"');
    expect(text(html)).toContain("Next section: Equations for uniform acceleration");
  });

  it("never says the student has learnt, finished or been marked on a part", () => {
    for (const s of third.sections) {
      const words = text(draw(s.blocks));
      expect(words, s.id).not.toMatch(/well done|you(’ve| have) (learnt|finished|completed|mastered)|\d+\s*%/i);
    }
  });

  it("keeps every old link target, and draws what follows a block straight after it", () => {
    for (const id of ["gradient-and-area", "area-with-signs", "starting-backwards", "reading-velocity-graphs", "tangents"]) expect(html, id).toContain(`<div id="${id}"`);
    const withCheck = draw(blocks(third, "motion-graphs"), { after: { "turning-graph": createElement("p", { "data-check": "robot" }, "robot check") } });
    const graph = withCheck.indexOf('id="turning-graph"');
    const check = withCheck.indexOf("data-check");
    expect(graph).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(graph);
    for (const later of ['id="area-with-signs"', 'id="starting-backwards"', 'id="velocity-and-position"']) expect(withCheck.indexOf(later), later).toBeGreaterThan(check);
    expect(withCheck.match(/data-check/g)).toHaveLength(1);
  });

  it("hands the graph what it sends a student on to", () => {
    const withNext = draw(blocks(third, "motion-graphs"), { next: { "turning-graph": createElement("a", { href: "#check-p21-robot" }, "Try the robot graph") } });
    expect(withNext).toMatch(/<div data-graph=""><a href="#check-p21-robot">Try the robot graph<\/a><\/div>/);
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
