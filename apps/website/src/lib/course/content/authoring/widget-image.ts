import "server-only";
import sharp from "sharp";
import { mapLinear, pointsToPath } from "@/components/course/figures/geometry";
import { formatValue, formatWithUnit } from "../../calc";
import { resolveFigure } from "../../figures/references";
import type { InteractiveBlock } from "../../lessons/blocks/interactive";
import { formulaInitialValues, formulaSubstitutionLine } from "../../lessons/blocks/interactive/formula-explorer";
import { effectiveYRange, graphInitialValues, sampleCurve, type GraphSettings } from "../../lessons/blocks/interactive/graph-explorer";
import { displayUnit } from "../../lessons/blocks/interactive/shared";
import { resolveOntoAxes, toVectorXY, vectorResultant, type VectorSettings } from "../../lessons/blocks/interactive/vector-board";
import { listItems } from "../store";
import type { Item } from "../types";
import { drawFigure } from "./figures";
import { course } from "./topics";

// A static view of the kit's initial values for the author. Never render
// supplied markup. All labels are text and all geometry comes from the kit.
const colours = { cyan: "#087e99", indigo: "#4f46e5", coral: "#cd4919" };
function label(x: number, y: number, text: string, max: number, size = 16, colour = "#16344a") {
  const chars = Array.from(text.replace(/[^\p{L}\p{M}\p{N}\p{P}\p{S} ]/gu, " "));
  const line = chars.length > max ? chars.slice(0, max - 1).join("") + "…" : chars.join("");
  const safe = line.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${colour}">${safe}</text>`;
}
const line = (x: number, y: number, u: number, v: number, colour = "#a1b8c7", width = 2) =>
  `<path d="M${x} ${y} L${u} ${v}" stroke="${colour}" stroke-width="${width}"/>`;

function graph(settings: GraphSettings) {
  const params = graphInitialValues(settings);
  const { x, y } = settings.axes;
  const range = effectiveYRange(settings, params);
  const px = (n: number) => mapLinear(n, x.min, x.max, 88, 650);
  const py = (n: number) => mapLinear(n, range.min, range.max, 354, 100);
  let plot = label(24, 78, [y.label, displayUnit(y.unit)].join(" "), 60) +
    label(230, 410, [x.label, displayUnit(x.unit)].join(" "), 46);
  // Keep tick marks on the configured grid, thinning only crowded labels.
  function ticks({ min, max, tickStep }: typeof range) {
    const step = tickStep * Math.max(1, Math.ceil((max - min) / tickStep / 8));
    const first = Math.ceil(min / step) * step;
    return Array.from({ length: 9 }, (_, i) => first + i * step).filter(n => n <= max);
  }
  for (const a of ticks(x)) {
    plot += line(px(a), 100, px(a), 354, "#dce8ed", 1) + label(px(a) - 10, 380, formatValue(a), 10, 14);
  }
  for (const b of ticks(range)) {
    plot += line(88, py(b), 650, py(b), "#dce8ed", 1) + label(14, py(b) + 5, formatValue(b), 9, 14);
  }
  const zeroY = Math.max(100, Math.min(354, py(0)));
  const zeroX = Math.max(88, Math.min(650, px(0)));
  plot += line(88, zeroY, 650, zeroY) + line(zeroX, 100, zeroX, 354);
  plot += '<clipPath id="plot"><rect x="88" y="100" width="562" height="254"/></clipPath>';
  settings.curves.forEach((curve, i) => {
    const colour = colours[curve.colorRole ?? (i ? "indigo" : "cyan")];
    const path = pointsToPath(sampleCurve(settings, curve, params, 100).map(p => ({ x: px(p.x), y: py(p.y) })));
    plot += `<path clip-path="url(#plot)" d="${path}" stroke="${colour}" fill="none" stroke-width="3" stroke-dasharray="${curve.style === "dashed" ? "8 6" : "none"}"/>`;
    plot += label(28 + i * 330, 450, curve.label, 32, 16, colour);
  });
  return plot;
}

function vectors(settings: VectorSettings) {
  const scale = 170 / settings.scale.maxMagnitude;
  const px = (x: number) => 210 + x * scale;
  const py = (y: number) => 246 - y * scale;
  let plot = line(40, 246, 380, 246) + line(210, 76, 210, 416);
  let x = 0, y = 0;
  const initial = settings.vectors.map(toVectorXY);
  initial.forEach((v, i) => {
    const u = x + v.x, w = y + v.y;
    const colour = colours[v.colorRole];
    const angle = -Math.atan2(v.y, v.x) * 180 / Math.PI;
    plot += line(px(x), py(y), px(u), py(w), colour, 3);
    if (v.x || v.y) plot += `<path d="M0 0 L-12 -6 L-12 6 Z" fill="${colour}" transform="translate(${px(u)} ${py(w)}) rotate(${angle})"/>`;
    plot += label(412, 105 + i * 74, v.label, 24, 17, colour);
    plot += label(412, 131 + i * 74, `(${formatValue(v.x)}, ${formatValue(v.y)}) ${displayUnit(settings.scale.unit)}`, 27);
    if (settings.task === "add") {
      x = u;
      y = w;
    } else {
      const { parallel } = resolveOntoAxes(v, settings.axisAngleDeg);
      const rad = (settings.axisAngleDeg ?? 0) * Math.PI / 180;
      const a = px(parallel * Math.cos(rad)), b = py(parallel * Math.sin(rad));
      plot += `<g stroke-dasharray="5 4">${line(210, 246, a, b)}${line(a, b, px(u), py(w))}</g>`;
    }
  });
  if (settings.task === "add") {
    const { magnitude } = vectorResultant(initial);
    plot += `<g stroke-dasharray="6 4">${line(210, 246, px(x), py(y), "#16344a")}</g>`;
    plot += label(412, 415, "Resultant", 24, 17);
    plot += label(412, 441, formatWithUnit(magnitude, displayUnit(settings.scale.unit)), 27);
  }
  return plot;
}

export async function widgetImage(block: InteractiveBlock, runId: string, warnings: string[]) {
  let height = 480;
  let body = label(24, 38, block.settings.title ?? block.widget, 48, 22);
  const layers: sharp.OverlayOptions[] = [];
  switch (block.widget) {
    case "graph-explorer":
      body += graph(block.settings);
      break;
    case "vector-board":
      body += vectors(block.settings);
      break;
    case "formula-explorer": {
      const { settings } = block;
      height = 168 + settings.quantities.length * 64;
      body += label(24, 82, formulaSubstitutionLine(settings, formulaInitialValues(settings)), 54, 20, colours.cyan);
      settings.quantities.forEach((q, i) => {
        const y = 124 + i * 64;
        const x = mapLinear(q.start, q.min, q.max, 272, 634);
        body += label(24, y, q.name, 23) + label(24, y + 23, formatWithUnit(q.start, displayUnit(q.unit)), 24, 16, colours.cyan);
        body += line(272, y, 634, y) + line(272, y, x, y, colours.cyan, 4) + `<circle cx="${x}" cy="${y}" r="7" fill="${colours.cyan}"/>`;
        body += label(262, y + 25, formatValue(q.min), 10, 14) + label(606, y + 25, formatValue(q.max), 10, 14);
      });
      body += label(24, height - 24, settings.condition, 68, 15);
      break;
    }
    case "step-through-figure": {
      const items = await listItems(course);
      height = 68 + 180 * Math.ceil(block.settings.stages.length / 2);
      for (const [i, stage] of block.settings.stages.entries()) {
        const left = 24 + 330 * (i % 2), top = 96 + 180 * Math.floor(i / 2);
        body += label(left, top - 14, `${i + 1}. ${stage.title}`, 32, 15);
        const item = items.find((f): f is Item<"figure"> => f.kind === "figure" && f.ref === stage.figure.id);
        const owner = item?.draft?.by.userId === "agent:" + runId;
        const record = resolveFigure(item, stage.figure, owner && item?.draft?.body.sourceRevision === stage.figure.revision);
        const png = record?.source.use === "notes" && (await drawFigure(record.source)).png;
        if (png) {
          layers.push({ left, top, input: await sharp(png).resize(294, 128, { fit: "contain", background: "white" }).png().toBuffer() });
        } else {
          warnings.push(`Stage ${i + 1} needs an approved notes figure or a drawing from this run.`);
          body += label(left, top + 54, "Drawing unavailable", 30, 16, colours.coral);
        }
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="${height}" font-family="sans-serif"><rect width="100%" height="100%" fill="white"/>${body}</svg>`;
  return sharp(Buffer.from(svg)).composite(layers).png().toBuffer();
}
