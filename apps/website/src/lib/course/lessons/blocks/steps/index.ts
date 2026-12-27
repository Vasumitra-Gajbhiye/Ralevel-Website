import { z } from "zod";
import { defineBlock, type BlockData } from "../definition";
import { id, text, str, isRecord, steps, readSteps, firstWords, stepFields } from "../shared";

const write = z.object({ prompt: text(2000), check: z.array(text(400)).min(1).max(8) }).strict();

export type WriteFirst = BlockData<z.infer<typeof write>>;

/** The task to do on paper first, if the block has one. */
function writeOf(v: unknown): WriteFirst | undefined {
  if (!isRecord(v)) return undefined;
  const check = Array.isArray(v.check) ? v.check.map(str) : [];
  return { prompt: str(v.prompt), check: check.length ? check : [""] };
}

export const blankWrite = (): WriteFirst => ({ prompt: "", check: [""] });

const schema = z.object({ id: id.optional(), kind: z.literal("steps"), title: text(200), md: text(4000).optional(), steps, write: write.optional() }).strict();

export default defineBlock(schema, {
  order: 40,
  name: "Steps",
  hint: "A method, one step at a time.",
  read(v) {
    const write = writeOf(v.write);
    return { kind: "steps" as const, title: str(v.title), ...(typeof v.md === "string" && { md: v.md }), steps: readSteps(v.steps), ...(write && { write }) };
  },
  clean(block) {
    if (block.md === "") delete block.md;
  },
  title: (block) => firstWords(block.title),
  check(block, { markdown }) {
    markdown("title", block.title);
    if (block.md !== undefined) markdown("md", block.md);
    block.steps.forEach((s, j) => {
      markdown(`steps.${j}.title`, s.title);
      markdown(`steps.${j}.md`, s.md);
    });
    if (block.write) {
      markdown("write.prompt", block.write.prompt);
      block.write.check.forEach((c, j) => markdown(`write.check.${j}`, c));
    }
  },
  fields(block, { name, key, at }) {
    return [
      ...at("md", `${name}: ${block.title}`, `**${block.title}**\n\n${block.md ?? ""}`),
      ...at("write", `${block.title}, to write first`, block.write?.prompt),
      ...stepFields(`${key}.steps`, block.title, block.steps),
      ...at("check", `${block.title}, what to check`, block.write?.check.map((c) => `- ${c}`).join("\n")),
    ];
  },
});
