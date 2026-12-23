import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { lessonRevisions } from "@/lib/course/lessons";
import type { GraphPrediction, MotionGraph } from "@/lib/course/lessons/types";
import MotionFeedback from "../MotionFeedback";

// EDU-01 in the student experience audit. Every sentence in the box must be
// about a graph the student can identify: the one on screen, or the first one
// by name.

const COURSE = "cambridge/physics/9702/2025-2027";
const block = lessonRevisions(COURSE)
  .flatMap((lesson) => lesson.sections.flatMap((s) => s.blocks))
  .find((b) => b.kind === "motion-graph");
if (block?.kind !== "motion-graph") throw new Error("The lesson has no graph to explore");
const first: MotionGraph = block.graph;
const prediction: GraphPrediction = block.prediction;

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([.,:])/g, "$1")
    .trim();
const said = (graph: MotionGraph, answer: number | null) =>
  text(renderToStaticMarkup(createElement(MotionFeedback, { first, graph, prediction, answer, onRestore: () => {}, onGoal: () => {} })));

const VERDICT = /Not quite|Yes, /;
const INSTRUCTION = prediction.next.prompt;

describe("on the first graph", () => {
  it("replies to a wrong prediction and asks for one change", () => {
    const html = said(first, 10);
    expect(html).toContain("Not quite. It’s 8 m, not 10 m.");
    expect(html).toContain("10 m is the distance.");
    expect(html).toContain(`Try this. ${INSTRUCTION}`);
    expect(html).toContain("Set the end velocity to 0 for me");
    expect(html).not.toContain("First graph:");
  });

  it("confirms a right one", () => {
    expect(said(first, 8)).toContain("Yes, 8 m.");
  });

  it("gives no verdict to someone who skipped the prediction", () => {
    const html = said(first, null);
    expect(html).not.toMatch(VERDICT);
    expect(html).toContain(`Try this. ${INSTRUCTION}`);
  });
});

describe.each([
  ["they predicted 10 m", 10],
  ["they predicted 8 m", 8],
  ["they skipped", null],
])("once the graph has changed (%s)", (_name, answer) => {
  it("puts the reply away and names the first graph by its totals", () => {
    for (const graph of [{ ...first, end: -1 }, { ...first, end: 0 }, { start: -2, end: 0, duration: 4 }, { start: -2, end: -6, duration: 4 }]) {
      const html = said(graph, answer);
      expect(html, JSON.stringify(graph)).not.toMatch(VERDICT);
      expect(html, JSON.stringify(graph)).toContain("First graph: 8 m displacement, 10 m distance.");
      expect(html, JSON.stringify(graph)).toContain("Restore the first graph");
      // No reply written for the first graph is left beside another one.
      for (const choice of prediction.choices) expect(html, JSON.stringify(graph)).not.toContain(choice.reply);
    }
  });

  it("keeps asking for the end velocity while only that has moved", () => {
    const html = said({ ...first, end: -1 }, answer);
    expect(html).toContain(`Keep going. ${INSTRUCTION}`);
    expect(html).not.toContain("Now both");
  });

  it("says what was reached at the end asked for, and stops asking", () => {
    const html = said({ ...first, end: 0 }, answer);
    expect(html).toContain(`Now both are 12 m. ${prediction.next.done}`);
    expect(html).not.toContain(INSTRUCTION);
  });

  // The audit's reproduction: Always backwards, then the end raised to 0.
  it("never repeats the instruction, or claims the two are equal, once the start has changed", () => {
    const html = said({ start: -2, end: 0, duration: 4 }, answer);
    expect(html).not.toContain(INSTRUCTION);
    expect(html).not.toContain("Now both");
    expect(html).not.toContain(prediction.next.done);
    expect(html).toContain("This is your own graph now.");
  });

  it("says the same after a change of time", () => {
    const html = said({ ...first, duration: 5, end: 0 }, answer);
    expect(html).not.toContain(INSTRUCTION);
    expect(html).not.toContain("Now both");
  });
});

describe("the task the lesson sets", () => {
  it("ends on a graph where displacement and distance really are equal", () => {
    // “Now both are …” is only true if nothing is below the axis at the end asked for.
    expect(first.end).not.toBe(prediction.next.end);
    expect(said({ ...first, end: prediction.next.end }, null)).toContain("Now both are");
  });
});
