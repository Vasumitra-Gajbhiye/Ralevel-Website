import { z } from "zod";
import { defineBlock } from "../definition";
import { id, text, str, firstWords } from "../shared";

// The section uses the goal ID as a page address. Scope describes the task and done summarises it.
const schema = z.object({ id: id.optional(), kind: z.literal("goal"), title: text(120), scope: text(200).optional(), done: text(400).optional() }).strict();

export default defineBlock(schema, {
  order: 80,
  name: "Part of the section",
  hint: "A heading that starts something a student can do, then stop.",
  read(v) {
    return {
      kind: "goal" as const,
      title: str(v.title),
      ...(typeof v.scope === "string" && v.scope && { scope: v.scope }),
      ...(typeof v.done === "string" && v.done && { done: v.done }),
    };
  },
  title: (block) => firstWords(block.title),
  check(block, { markdown, problem }) {
    if (!block.id) {
      problem("id", "A part of the section needs an ID, so the list of parts can link to it.");
    }
    markdown("title", block.title);
    if (block.scope !== undefined) markdown("scope", block.scope);
    if (block.done !== undefined) markdown("done", block.done);
  },
  fields(block, { name, at }) {
    return [
      ...at("title", `${name}: ${block.title}`, `**${block.title}**${block.scope ? `\n\n${block.scope}` : ""}`),
      ...at("done", `${block.title}, where it ends`, block.done),
    ];
  },
});
