import { figurePart } from "../figures/parts";
import { z } from "zod";
import { id, text } from "../lessons/blocks/shared";

export const figureRefSchema = z.strictObject({ id, revision: z.number().int().positive() });
export type FigureRef = z.infer<typeof figureRefSchema>;

const brief = {
  subject: text(200),
  recipe: text(100),
  point: text(400),
  title: text(200).regex(/^[^<>]+$/),
  desc: text(420).min(40).regex(/^[^<>]+$/), // Also the accessible text alternative.
  numbers: z.record(text(100), text(400)),
  height: z.number().int().min(200).max(660).optional(),
  parts: z.array(figurePart).min(1).max(64), // Back to front.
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
