import type { CourseKey } from "../../ids";
import { ContentError } from "../errors";
import type { FigureSource } from "../figure";
import type { Finding } from "../findings";
import type { Item } from "../types";
import type { Actor } from "../workflow";

// Phase 3 adapter. Once merged, import * as kit from "../../figures" and
// return kit here. Only the kit may supply SVG or PNG.
export interface FigureKit {
  drawFigure(source: FigureSource): Promise<{ svg: string; png: Uint8Array | null; findings: Finding[] }>;
  saveFigure(input: { course: CourseKey; topicId: string; actor: Actor; source: FigureSource; version: number; note: string }): Promise<Item<"figure">>;
}
export function figureKit(): FigureKit {
  throw new ContentError(409, "Figure drawing is not available yet. Stop and tell the owner.");
}
