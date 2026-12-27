import { z } from "zod";
import { defineBlock, type BlockData } from "../definition";
import { motion, V_MAX } from "../../../motion-graph";
import { id, text, finiteNumber, str, isRecord, finite, graph, graphOf, graphGap, blankGraph, firstWords, graphText } from "../shared";

export const blankPredictionChoice = () => ({ value: undefined as unknown as number, reply: "" });

const EPSILON = 1e-9;

const schema = z
  .object({
    id: id.optional(),
    kind: z.literal("motion-graph"),
    graph,
    prediction: z
      .object({
        intro: text(1000),
        question: text(500),
        answer: finiteNumber,
        choices: z.array(z.object({ value: finiteNumber, reply: text(1000) }).strict()).min(2).max(6),
        next: z.object({ end: finiteNumber, prompt: text(1000), done: text(1000) }).strict(),
        working: text(200).optional(),
      })
      .strict(),
  })
  .strict();

export type GraphPrediction = BlockData<z.infer<typeof schema>>["prediction"];

export default defineBlock(schema, {
  order: 70,
  name: "Interactive graph",
  hint: "A graph students can change.",
  idPrefix: "graph",
  read(v) {
    const p = isRecord(v.prediction) ? v.prediction : {};
    const next = isRecord(p.next) ? p.next : {};
    const choices = (Array.isArray(p.choices) ? p.choices : []).filter(isRecord).map((c) => ({ value: finite(c.value), reply: str(c.reply) }));
    return {
      kind: "motion-graph" as const,
      graph: graphOf(v.graph) ?? blankGraph(),
      prediction: {
        intro: str(p.intro),
        question: str(p.question),
        answer: finite(p.answer),
        choices: choices.length ? choices : [blankPredictionChoice(), blankPredictionChoice()],
        next: { end: finite(next.end), prompt: str(next.prompt), done: str(next.done) },
        ...(typeof p.working === "string" && p.working && { working: p.working }),
      },
    } as BlockData<z.infer<typeof schema>>;
  },
  title: (block) => firstWords(block.prediction.question),
  previewGap(block, at) {
    const gap = graphGap(block.graph, `the graph in ${at}`);
    if (gap) return gap;
    const p = block.prediction;
    const numbers = [p.answer, p.next.end, ...p.choices.map((c) => c.value)];
    return numbers.some((n) => typeof n !== "number" || !Number.isFinite(n))
      ? `Fill in the numbers in ${at}’s question, choices and next step`
      : null;
  },
  check(block, { markdown, graph, problem }) {
    graph("graph", block.graph);
    const { prediction } = block;
    if (block.graph.duration > 0) {
      const m = motion(block.graph);
      if (Math.abs(prediction.answer - m.displacement) > EPSILON) {
        problem("prediction.answer", `Prediction answer (${prediction.answer}) doesn’t match the graph’s displacement (${m.displacement}).`);
      }
      if (!prediction.choices.some((c) => Math.abs(c.value - prediction.answer) <= EPSILON)) {
        problem("prediction.answer", "The prediction answer must be one of the choices.");
      }
      const seenValues = new Set<number>();
      prediction.choices.forEach((c, j) => {
        if (seenValues.has(c.value)) {
          problem(`prediction.choices.${j}.value`, `Two prediction choices have the same value (${c.value}).`);
        } else {
          seenValues.add(c.value);
        }
      });
      if (!Number.isFinite(prediction.next.end) || Math.abs(prediction.next.end) > V_MAX) {
        problem("prediction.next.end", `Next end velocity must be between −${V_MAX} and ${V_MAX} m s⁻¹.`);
      }
      const next = motion({ ...block.graph, end: prediction.next.end });
      if (Math.abs(next.distance - next.displacement) > EPSILON) {
        problem("prediction.next.end", `Setting the end velocity to ${prediction.next.end} doesn’t make distance equal displacement.`);
      }
    }
    markdown("prediction.intro", prediction.intro);
    markdown("prediction.question", prediction.question);
    prediction.choices.forEach((c, j) => {
      markdown(`prediction.choices.${j}.reply`, c.reply);
    });
    markdown("prediction.next.prompt", prediction.next.prompt);
    markdown("prediction.next.done", prediction.next.done);
    if (prediction.working !== undefined) markdown("prediction.working", prediction.working);
  },
  fields(block, { name, at }) {
    const { prediction: p } = block;
    return [
      ...at("graph", name, graphText(block.graph)),
      ...at("prediction", `${name}, prediction`, `${p.intro}\n\n${p.question}\n\nAnswer: ${p.answer} m`),
      ...p.choices.flatMap((c, i) => at(`choice-${i}`, `${name}, reply to ${c.value} m`, c.reply)),
      ...at("next", `${name}, what to try next`, `${p.next.prompt}\n\nAt ${p.next.end} m/s: ${p.next.done}`),
      ...at("working", `${name}, calculation offered`, p.working),
    ];
  },
});
