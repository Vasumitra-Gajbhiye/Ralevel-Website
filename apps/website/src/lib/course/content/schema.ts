import { topicPlanSchema } from "./plan";
import { figureRecordSchema, figureRefSchema } from "./figure";
import { blockSchema } from "../lessons/blocks";
import { figure } from "../lessons/blocks/figure";
import { text, id, finiteNumber as finite, graph, steps } from "../lessons/blocks/shared";
import { z } from "zod";
import { UNITS, type UnitId } from "../practice/units";
import type { ActiveItemKind, QuestionBody, SectionBody } from "./types";

// The exact shape a lesson section or question may have. Unknown fields are
// refused, so nothing unexpected is stored. Client-safe.

const chart = z
  .object({
    shows: z.enum(["displacement", "velocity", "acceleration"]),
    points: z.array(z.object({ t: finite, y: finite, gradient: finite.optional() }).strict()).min(2).max(12),
    time: z.object({ max: finite, step: finite }).strict(),
    values: z.object({ min: finite, max: finite, step: finite }).strict(),
    tangent: z.object({ at: finite, from: finite, to: finite }).strict().optional(),
  })
  .strict();

export const sectionSchema: z.ZodType<SectionBody> = z
  .object({
    opening: text(1000).optional(),
    blocks: z.array(blockSchema).min(1).max(40),
    quick: z
      .object({
        points: z.array(text(1000)).min(1).max(12),
        trap: text(1000),
        recall: z.object({ prompt: text(1000), answer: text(2000) }).strict(),
        figure: z.object({ figure, caption: text(1000) }).strict().optional(),
      })
      .strict(),
  })
  .strict();

const written = {
  skill: id,
  points: z.tuple([z.string().regex(/^\d+(\.\d+)+$/)], z.string().regex(/^\d+(\.\d+)+$/)),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  marks: z.number().int().min(1).max(20),
  prompt: text(4000),
  picture: figureRefSchema.optional(),
  graph: graph.optional(),
  chart: chart.optional(),
  reveal: z.enum(["area", "gradient"]).optional(),
  hint: text(1000),
  right: text(2000),
  solution: steps,
  explain: z.object({ section: id, block: id, title: text(200) }).strict(),
  sum: z.string().trim().min(1).max(200).optional(),
};
const unit = z.enum(Object.keys(UNITS) as [UnitId, ...UnitId[]]);
const choiceId = z.enum(["a", "b", "c", "d"]);
const choice = z.object({ id: choiceId, md: text(1000), picture: figureRefSchema.optional(), chart: chart.optional(), reply: text(2000).optional(), misconception: id.optional() }).strict();

export const questionSchema: z.ZodType<QuestionBody> = z.discriminatedUnion("format", [
  z
    .object({
      ...written,
      format: z.literal("choice"),
      answer: choiceId,
      choices: z.tuple([choice, choice, choice, choice]),
      ordered: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      ...written,
      format: z.literal("number"),
      answer: z
        .object({
          value: finite,
          unit,
          // Every revision saved from now on says how it is marked. The checks refuse one that doesn't.
          marking: z
            .discriminatedUnion("rule", [
              z.object({ rule: z.literal("exact") }).strict(),
              z.object({ rule: z.literal("measured"), range: z.number().positive().finite(), reason: text(400) }).strict(),
            ])
            .optional(),
          // Only so a revision written before the marking contract can still be read and restored.
          tolerance: z.number().positive().finite().optional(),
          figures: z.number().int().min(1).max(6).optional(),
          md: text(200),
        })
        .strict(),
      units: z.array(unit).min(1).max(8).refine((units) => units.length > 1 || units[0] === "unitless", "Offer at least two units or just no unit."),
      slips: z
        .array(z.object({ value: finite, tolerance: z.number().positive().finite().optional(), reply: text(2000), misconception: id.optional() }).strict())
        .max(8),
      otherwise: text(2000),
    })
    .strict(),
]);

/** A graph in a half-written draft, kept only when it is whole. */
export const readChart = (value: unknown) => chart.safeParse(value).data;

const schemas = { section: sectionSchema, question: questionSchema, plan: topicPlanSchema, figure: figureRecordSchema };
export const bodySchema = <K extends ActiveItemKind>(kind: K) => schemas[kind];

/** The first problem in words, such as "Solution 2, title: is empty". */
export function shapeProblems(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path.map((p) => (typeof p === "number" ? p + 1 : p)).join(" ");
    const what = issue.code === "too_small" ? "is empty or too short" : issue.code === "too_big" ? "is too long" : issue.message.charAt(0).toLowerCase() + issue.message.slice(1); // Quoted names and units keep their case.
    return `${where ? `${where[0].toUpperCase()}${where.slice(1)}` : "This"}: ${what}`;
  });
}
