import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str, firstWords } from "../shared";

const schema = z.object({ id: id.optional(), kind: z.literal("trap"), title: text(200), md: text(4000) }).strict();

export default defineBlock(schema, {
  order: 30,
  name: "Watch out",
  hint: "A common mistake.",
  read(v) {
    return { kind: "trap" as const, title: str(v.title), md: str(v.md) };
  },
  title: (block) => firstWords(block.title),
  check(block, { markdown }) {
    markdown("title", block.title);
    markdown("md", block.md);
  },
  fields(block, { name, at }) {
    return at("md", `${name}: ${block.title}`, `**${block.title}**\n\n${block.md}`);
  },
});
