import { figurePart } from "../figures/parts";
import { z } from "zod";
import { id, text } from "../lessons/blocks/shared";

export const figureRefSchema = z.strictObject({ id, revision: z.number().int().positive() });
export type FigureRef = z.infer<typeof figureRefSchema>;

// The kit checks every label against the other labels and lines. Bound the
// whole drawing before outlining, even when each ruler or plot is small.
const parts = z.array(figurePart).min(1).max(64).superRefine((layers, ctx) => {
  let marks = 0;
  let points = 0;
  for (const layer of layers) {
    if (layer.part === "ruler") marks += 1 + Math.round((layer.to - layer.from) / layer.every);
    if ("points" in layer) points += layer.points.length;
    if (layer.part !== "plot") continue;
    marks += (layer.xTicks?.length ?? 0) + (layer.yTicks?.length ?? 0);
    points += (layer.dots?.length ?? 0) + 241 * (layer.curves?.length ?? 0); // kit.plot samples 240 intervals
    for (const line of [...layer.lines, ...(layer.guides ?? [])]) points += line.length;
    for (const area of layer.areas ?? []) points += area.points.length;
  }
  if (marks > 128) ctx.addIssue({ code: "custom", message: "Use at most 128 ruler and axis marks in one figure." });
  if (points > 4096) ctx.addIssue({ code: "custom", message: "Use at most 4096 points in one figure, including sampled curves." });
});

const brief = {
  subject: text(200),
  recipe: text(100),
  point: text(400),
  title: text(200).regex(/^[^<>]+$/),
  desc: text(420).min(40).regex(/^[^<>]+$/), // Also the accessible text alternative.
  numbers: z.record(text(100), text(400)),
  height: z.number().int().min(200).max(660).optional(),
  parts, // Back to front.
};

// The server derives Desk ink or Two-ink plate from use. No style or SVG input.
export const figureSourceSchema = z.discriminatedUnion("use", [
  z.strictObject({
    id, use: z.literal("notes"), ...brief,
    colours: z.strictObject({ cyan: text(100).optional(), indigo: text(100).optional(), coral: text(100).optional() }),
  }),
  z.strictObject({ id, use: z.literal("question"), ...brief, focus: text(200), answer: z.array(text(200)).min(1).max(32) }),
]);

/** Only the server supplies the drawing and the revision of its source. */
export const figureRecordSchema = z.strictObject({
  source: figureSourceSchema,
  sourceRevision: z.number().int().positive(),
  svg: z.string().min(1),
});
export type FigureSource = z.infer<typeof figureSourceSchema>;
export type FigureRecord = z.infer<typeof figureRecordSchema>;
