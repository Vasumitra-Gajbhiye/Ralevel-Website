import "server-only";
import { renderSource } from "@ralevel/figures";
import sharp from "sharp";
import { figureSourceSchema, type FigureSource } from "../content/figure";
import type { Finding } from "../content/findings";
import { cleanFigure } from "./sanitize";

export function renderFigure(input: FigureSource): { svg: string; findings: Finding[] } {
  const source = figureSourceSchema.parse(input);
  const findings: Finding[] = [];
  try {
    const result = renderSource(source);
    for (const message of result.errors) findings.push({ level: "problem", message });
    for (const message of result.notes) findings.push({ level: "warning", message });
    if (result.svg) return { svg: cleanFigure(result.svg), findings };
  } catch (error) {
    findings.push({ level: "problem", message: error instanceof Error ? error.message : "Could not draw the figure." });
  }
  if (!findings.some((f) => f.level === "problem")) findings.push({ level: "problem", message: "Empty drawing." });
  return { svg: "", findings };
}

export async function drawFigure(source: FigureSource) {
  const { svg, findings } = renderFigure(source);
  const png = svg ? await sharp(Buffer.from(svg), { density: 144 }).flatten({ background: "white" }).png().toBuffer() : null;
  return { svg, png, findings };
}
