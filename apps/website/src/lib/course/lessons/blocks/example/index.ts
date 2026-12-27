import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str, graph, graphOf, graphGap, steps, readSteps, firstWords, graphText, stepFields } from "../shared";

const schema = z
  .object({ id: id.optional(), kind: z.literal("example"), title: text(200), question: text(4000), graph: graph.optional(), steps, answer: text(2000) })
  .strict();

export default defineBlock(schema, {
  order: 50,
  name: "Worked example",
  hint: "A question with its working.",
  read(v) {
    const graph = graphOf(v.graph);
    return { kind: "example" as const, title: str(v.title), question: str(v.question), ...(graph && { graph }), steps: readSteps(v.steps), answer: str(v.answer) };
  },
  title: (block) => firstWords(block.title),
  previewGap: (block, at) => graphGap(block.graph, `the graph in ${at}`),
  check(block, { markdown, graph }) {
    if (block.graph) graph("graph", block.graph);
    markdown("title", block.title);
    markdown("question", block.question);
    block.steps.forEach((s, j) => {
      markdown(`steps.${j}.title`, s.title);
      markdown(`steps.${j}.md`, s.md);
    });
    markdown("answer", block.answer);
  },
  fields(block, { name, key, at }) {
    return [
      ...at("question", `${name}: ${block.title}`, `**${block.title}**\n\n${block.question}`),
      ...at("graph", `${block.title}, graph`, block.graph && graphText(block.graph)),
      ...stepFields(`${key}.steps`, block.title, block.steps),
      ...at("answer", `${block.title}, answer`, block.answer),
    ];
  },
});
