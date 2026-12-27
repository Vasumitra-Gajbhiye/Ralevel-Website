"use client";

import type { ComponentType } from "react";
import type {
  InteractiveBlock,
  WidgetRenderers,
  widgetSettings,
} from "@/lib/course/lessons/blocks/interactive";
import FormulaExplorer from "./FormulaExplorer";
import GraphExplorer from "./GraphExplorer";
import StepThroughFigure, { type FigureStageRenderer } from "./StepThroughFigure";
import VectorBoard from "./VectorBoard";

/** Registered client renderer map matching WidgetRenderers<typeof widgetSettings>. */
export const widgetRenderers: WidgetRenderers<typeof widgetSettings> = {
  "formula-explorer": FormulaExplorer,
  "graph-explorer": GraphExplorer,
  "vector-board": VectorBoard,
  "step-through-figure": StepThroughFigure,
};

export function InteractiveWidget({
  block,
  renderFigure,
}: {
  block: InteractiveBlock;
  renderFigure?: FigureStageRenderer;
}) {
  if (block.widget === "step-through-figure") {
    return <StepThroughFigure block={block} renderFigure={renderFigure} />;
  }
  const Renderer = widgetRenderers[block.widget] as ComponentType<{ block: InteractiveBlock }>;
  return <Renderer block={block} />;
}

export type { FigureStageRenderer };
