import { ContentError } from "../errors";
import type { FigureRecord, FigureSource } from "../figure";
import type { Finding } from "../findings";

// Phase 3 adapter. Only the kit may supply SVG or PNG. saveFigure must use
// the same version-checked draft callback as text submissions.
export interface FigureKit {
  drawFigure(source: FigureSource): Promise<{ svg: string; png: Uint8Array; findings: Finding[] }>;
  saveFigure(record: FigureRecord, saveDraft: (record: FigureRecord) => Promise<string>): Promise<string>;
}
export function figureKit(): FigureKit {
  throw new ContentError(409, "Figure drawing is not available yet. Stop and tell the owner.");
}
