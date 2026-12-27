import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str, firstWords } from "../shared";

const schema = z.object({ id: id.optional(), kind: z.literal("ask"), prompt: text(2000), answer: text(4000) }).strict();

export default defineBlock(schema, {
  order: 90,
  name: "Think first",
  hint: "A question to think about before the notes answer it. Never marked.",
  read(v) {
    return { kind: "ask" as const, prompt: str(v.prompt), answer: str(v.answer) };
  },
  title: (block) => firstWords(block.prompt),
  check(block, { markdown }) {
    markdown("prompt", block.prompt);
    markdown("answer", block.answer);
  },
  fields(block, { name, at }) {
    return [...at("prompt", name, block.prompt), ...at("answer", `${name}, answer`, block.answer)];
  },
});
