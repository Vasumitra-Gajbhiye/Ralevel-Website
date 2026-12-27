import type { CourseKey } from "../../ids";
import { ContentError } from "../errors";
import type { FigureSource } from "../figure";
import type { Finding } from "../findings";
import type { Item } from "../types";
import type { Actor } from "../workflow";

// FIGURES ADAPTER: not wired yet. When the figure kit lands, import its
// drawFigure and saveFigure here and return them from figureKit(). Nothing else
// in authoring changes. Only the kit may supply SVG or PNG.
// saveFigure must store a draft only, and refuse if `version` is out of date.
export interface FigureKit {
  drawFigure(source: FigureSource): Promise<{ svg: string; png: Uint8Array | null; findings: Finding[] }>;
  saveFigure(input: { course: CourseKey; topicId: string; actor: Actor; source: FigureSource; version: number; note: string }): Promise<Item<"figure">>;
}
export function figureKit(): FigureKit {
  throw new ContentError(409, "Figures are not available yet. Carry on without one and describe it in wanted when you submit.");
}
