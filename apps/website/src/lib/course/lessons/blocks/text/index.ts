import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str, firstWords } from "../shared";

const schema = z.object({ id: id.optional(), kind: z.literal("text"), md: text(8000) }).strict();

export default defineBlock(schema, {
  order: 10,
  name: "Text",
  hint: "A few paragraphs of explanation.",
  read(v) {
    return { kind: "text" as const, md: str(v.md) };
  },
  title: (block) => firstWords(block.md),
  check(block, { markdown }) {
    markdown("md", block.md);
  },
  fields(block, { name, at }) {
    return at("md", name, block.md);
  },
});
