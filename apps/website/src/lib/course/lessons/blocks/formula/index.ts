import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str, firstWords } from "../shared";

const schema = z.object({ id: id.optional(), kind: z.literal("formula"), tex: text(2000), condition: text(2000) }).strict();

export default defineBlock(schema, {
  order: 20,
  name: "Formula",
  hint: "A relationship and when it applies.",
  read(v) {
    return { kind: "formula" as const, tex: str(v.tex), condition: str(v.condition) };
  },
  title: (block) => firstWords(block.tex.replace(/\\[a-z]+/g, " "), 4),
  check(block, { markdown, maths }) {
    maths("tex", block.tex);
    markdown("condition", block.condition);
  },
  fields(block, { name, at }) {
    return [...at("tex", name, `$$${block.tex}$$`), ...at("condition", `${name}, when it applies`, block.condition)];
  },
});
