import { figureRefSchema } from "../../../content/figure";
import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str } from "../shared";

const legacy = z.enum(["journey", "three-graphs", "secant-tangent", "free-fall-apparatus", "projectile", "area-split", "launch"]);

export type FigureId = z.infer<typeof legacy>;
export const figure = z.union([legacy, figureRefSchema]);
export type LessonDrawing = z.infer<typeof figure>;
export const figureTitle = (f: LessonDrawing) => typeof f === "string" ? f : f.id + " v" + f.revision;

export const FIGURES: { id: FigureId; name: string }[] = [
  { id: "journey", name: "A journey on a map" },
  { id: "three-graphs", name: "Three motion graphs" },
  { id: "secant-tangent", name: "Secant and tangent" },
  { id: "free-fall-apparatus", name: "Free-fall apparatus" },
  { id: "projectile", name: "A projectile" },
  { id: "area-split", name: "Area as a rectangle and a triangle" },
  { id: "launch", name: "A launch at an angle" },
];

const schema = z
  .object({
    id: id.optional(),
    kind: z.literal("figure"),
    figure,
    caption: text(1000),
  })
  .strict();

export default defineBlock(schema, {
  order: 60,
  name: "Figure",
  hint: "One of our drawn figures.",
  read(v) {
    return { kind: "figure" as const, figure: figure.safeParse(v.figure).data ?? "journey", caption: str(v.caption) };
  },
  title: (block) => FIGURES.find((f) => f.id === block.figure)?.name ?? figureTitle(block.figure),
  check(block, { markdown }) {
    markdown("caption", block.caption);
  },
  fields(block, { name, at }) {
    return at("figure", name, `Figure “${figureTitle(block.figure)}”. ${block.caption}`);
  },
});
