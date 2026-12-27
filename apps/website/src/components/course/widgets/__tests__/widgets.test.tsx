import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WIDGET_SAMPLES } from "@/lib/course/lessons/blocks/interactive/samples";
import { InteractiveWidget } from "../renderers";
import StepThroughFigure from "../StepThroughFigure";

function strip(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

describe("widget components", () => {
  it("renders every sample widget with accessible live region and values table", () => {
    for (const sample of WIDGET_SAMPLES) {
      const html = renderToStaticMarkup(createElement(InteractiveWidget, { block: sample.block }));
      expect(html, `${sample.slug} aria-live`).toContain('aria-live="polite"');
      expect(html, `${sample.slug} caption`).toContain(sample.block.caption.slice(0, 25));
      // A predict-first widget keeps its values back until the guess is in.
      if (!sample.block.predict) expect(html, `${sample.slug} table`).toMatch(/<table\b/);
    }
  });

  it("renders FormulaExplorer with KaTeX display formula, condition, and predict-first gate", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "newtons-second-law")!;
    const html = renderToStaticMarkup(createElement(InteractiveWidget, { block: sample.block }));
    expect(html).toContain("katex");
    expect(strip(html)).toContain("Applies to a body of constant mass.");
    expect(strip(html)).toContain("Predict first.");
    // Controls stay locked behind the prediction gate until answered or skipped.
    expect(html).not.toContain('type="range"');
  });

  it("never shows the predicted answer before the guess", () => {
    for (const sample of WIDGET_SAMPLES.filter((s) => s.block.predict && s.block.widget !== "step-through-figure")) {
      const html = renderToStaticMarkup(createElement(InteractiveWidget, { block: sample.block }));
      // A graph's table only lists the line already drawn, so it stays.
      if (sample.block.widget !== "graph-explorer") expect(html, `${sample.slug} table`).not.toMatch(/<table\b/);
      expect(html, `${sample.slug} readouts`).not.toMatch(/Resultant \(R\)|Displacement \(0 to|Resultant force \(F\)|>Horizontal</);
    }
  });

  it("renders FormulaExplorer sliders and +/− buttons when there is no prediction gate", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "kinetic-energy")!;
    const html = renderToStaticMarkup(createElement(InteractiveWidget, { block: sample.block }));
    expect(html).toContain('type="range"');
    expect(html).toContain("Decrease mass");
    expect(html).toContain("Increase mass");
    expect(html).toContain("Hold Mass fixed");
  });

  it("renders GraphExplorer SVG with title, desc, and curve legend", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "wave-phase-compare")!;
    const html = renderToStaticMarkup(createElement(InteractiveWidget, { block: sample.block }));
    expect(html).toContain('role="img"');
    expect(html).toContain("<title");
    expect(html).toContain("<desc");
    expect(html).toContain("Reference wave");
    expect(html).toContain("Shifted wave");
    expect(html).toContain('type="range"');
  });

  it("renders VectorBoard SVG with arrowheads and keyboard sliders when unlocked", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "resolve-on-slope")!;
    const html = renderToStaticMarkup(createElement(InteractiveWidget, { block: sample.block }));
    expect(html).toContain("<marker");
    expect(html).toContain("Parallel to slope");
    expect(html).toContain("Perpendicular to slope");
    expect(html).toContain('type="range"');
    expect(html).toContain("Decrease w magnitude");
  });

  it("renders StepThroughFigure placeholder by default and supports custom renderFigure prop", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "free-fall-experiment")!;
    if (sample.block.widget !== "step-through-figure") throw new Error("Expected step-through-figure");

    const fallback = renderToStaticMarkup(createElement(StepThroughFigure, { block: sample.block }));
    expect(fallback).toContain("free-fall-setup");
    expect(fallback).toContain("Stage 1 of 3");
    expect(fallback).toContain("Show all stages");

    const custom = renderToStaticMarkup(
      createElement(StepThroughFigure, {
        block: sample.block,
        renderFigure: (ref, title) => createElement("div", { "data-custom-fig": ref.id }, `SVG:${title}`),
      }),
    );
    expect(custom).toContain('data-custom-fig="free-fall-setup"');
    expect(custom).toContain("SVG:Set up the electromagnet and trapdoor");
  });
});
