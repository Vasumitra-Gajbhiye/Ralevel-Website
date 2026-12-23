import { z } from "zod";
import { UNITS, type UnitId } from "../practice/units";
import type { ItemKind, QuestionBody, SectionBody } from "./types";

// The exact shape a lesson section or question may have. Unknown fields are
// refused, so nothing unexpected is stored. Client-safe.

const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/, "Use lowercase letters, numbers and hyphens");
const finite = z.number().finite();

const graph = z.object({ start: finite, end: finite, duration: finite }).strict();
const chart = z
  .object({
    shows: z.enum(["displacement", "velocity", "acceleration"]),
    points: z.array(z.object({ t: finite, y: finite, gradient: finite.optional() }).strict()).min(2).max(12),
    time: z.object({ max: finite, step: finite }).strict(),
    values: z.object({ min: finite, max: finite, step: finite }).strict(),
    tangent: z.object({ at: finite, from: finite, to: finite }).strict().optional(),
  })
  .strict();
const step = z.object({ title: text(200), md: text(4000) }).strict();
const steps = z.array(step).min(1).max(12);
const write = z.object({ prompt: text(2000), check: z.array(text(400)).min(1).max(8) }).strict();

const figure = z.enum(["journey", "three-graphs", "secant-tangent", "free-fall-apparatus", "projectile", "area-split", "launch"]);

const block = z.discriminatedUnion("kind", [
  z.object({ id: id.optional(), kind: z.literal("text"), md: text(8000) }).strict(),
  z.object({ id: id.optional(), kind: z.literal("formula"), tex: text(2000), condition: text(2000) }).strict(),
  z.object({ id: id.optional(), kind: z.literal("trap"), title: text(200), md: text(4000) }).strict(),
  z.object({ id: id.optional(), kind: z.literal("steps"), title: text(200), md: text(4000).optional(), steps, write: write.optional() }).strict(),
  z
    .object({ id: id.optional(), kind: z.literal("example"), title: text(200), question: text(4000), graph: graph.optional(), steps, answer: text(2000) })
    .strict(),
  z
    .object({
      id: id.optional(),
      kind: z.literal("figure"),
      figure,
      caption: text(1000),
    })
    .strict(),
  z
    .object({
      id: id.optional(),
      kind: z.literal("motion-graph"),
      graph,
      prediction: z
        .object({
          intro: text(1000),
          question: text(500),
          answer: finite,
          choices: z.array(z.object({ value: finite, reply: text(1000) }).strict()).min(2).max(6),
          next: z.object({ end: finite, prompt: text(1000), done: text(1000) }).strict(),
          working: text(200).optional(),
        })
        .strict(),
    })
    .strict(),
  z.object({ id: id.optional(), kind: z.literal("goal"), title: text(120), scope: text(200).optional(), done: text(400).optional() }).strict(),
  z.object({ id: id.optional(), kind: z.literal("ask"), prompt: text(2000), answer: text(4000) }).strict(),
]);

export const sectionSchema: z.ZodType<SectionBody> = z
  .object({
    opening: text(1000).optional(),
    blocks: z.array(block).min(1).max(40),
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
const choice = z.object({ id: choiceId, md: text(1000), chart: chart.optional(), reply: text(2000).optional(), misconception: id.optional() }).strict();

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
      units: z.array(unit).min(2).max(8),
      slips: z
        .array(z.object({ value: finite, tolerance: z.number().positive().finite().optional(), reply: text(2000), misconception: id.optional() }).strict())
        .max(8),
      otherwise: text(2000),
    })
    .strict(),
]);

/** A graph in a half-written draft, kept only when it is whole. */
export const readChart = (value: unknown) => chart.safeParse(value).data;

export const bodySchema = (kind: ItemKind) => (kind === "section" ? sectionSchema : questionSchema);

/** The first problem in words, such as "Solution 2, title: is empty". */
export function shapeProblems(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path.map((p) => (typeof p === "number" ? p + 1 : p)).join(" ");
    const what = issue.code === "too_small" ? "is empty or too short" : issue.code === "too_big" ? "is too long" : issue.message.toLowerCase();
    return `${where ? `${where[0].toUpperCase()}${where.slice(1)}` : "This"}: ${what}`;
  });
}
