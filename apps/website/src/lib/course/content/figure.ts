import { z } from "zod";
import { id, text } from "../lessons/blocks/shared";

export const figureRefSchema = z.strictObject({ id, revision: z.number().int().positive() });
export type FigureRef = z.infer<typeof figureRefSchema>;

// A closed subset of tools/figures/kit. Coordinates are canvas positions
// except for plot.lines, whose points are in the axes' data units.
const number = z.number().finite();
const point = z.tuple([number, number]);
const line = z.array(point).min(2);
const quantity = z.enum(["displacement", "velocity", "acceleration", "force", "current", "flow", "field", "change", "plain"]);
const part = z.discriminatedUnion("part", [
  z.strictObject({ part: z.literal("line"), points: line }),
  z.strictObject({ part: z.literal("ball"), centre: point, radius: number.positive() }),
  z.strictObject({ part: z.literal("block"), at: point, width: number.positive(), height: number.positive() }),
  z.strictObject({ part: z.literal("arrow"), from: point, to: point, quantity, label: text(100).optional() }),
  z.strictObject({ part: z.literal("text"), at: point, label: text(100) }),
  z.strictObject({ part: z.literal("name"), at: point, label: text(100), to: point }),
  z.strictObject({
    part: z.literal("plot"),
    at: z.tuple([number, number, number.positive(), number.positive()]),
    x: point, y: point, xName: text(100), yName: text(100),
    xTicks: z.array(number).optional(), yTicks: z.array(number).optional(),
    lines: z.array(line),
  }),
]);

const brief = {
  subject: text(200),
  recipe: text(100),
  point: text(400),
  title: text(200),
  desc: text(420).min(40), // Also the accessible text alternative.
  numbers: z.record(text(100), text(400)),
  parts: z.array(part).min(1), // Back to front.
};

// The server derives Desk ink or Two-ink plate from use. No style or SVG input.
export const figureSourceSchema = z.discriminatedUnion("use", [
  z.strictObject({
    id, use: z.literal("notes"), ...brief,
    colours: z.strictObject({ cyan: text(100).optional(), indigo: text(100).optional(), coral: text(100).optional() }),
  }),
  z.strictObject({ id, use: z.literal("question"), ...brief, focus: text(200), answer: z.array(text(200)).min(1) }),
]);

/** Only the server supplies the drawing and the revision of its source. */
export const figureRecordSchema = z.strictObject({
  source: figureSourceSchema,
  sourceRevision: z.number().int().positive(),
  svg: z.string().min(1),
});
export type FigureSource = z.infer<typeof figureSourceSchema>;
export type FigureRecord = z.infer<typeof figureRecordSchema>;
