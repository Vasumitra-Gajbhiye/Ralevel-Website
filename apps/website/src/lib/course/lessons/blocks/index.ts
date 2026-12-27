import { z } from "zod";
import type { BlockData, BlockOptions } from "./definition";
import textBlock from "./text";
import formulaBlock from "./formula";
import trapBlock from "./trap";
import stepsBlock from "./steps";
import exampleBlock from "./example";
import figureBlock from "./figure";
import motionGraphBlock from "./motion-graph";
import goalBlock from "./goal";
import askBlock from "./ask";

// Registration order is the order of the buttons in the staff editor.
export const blocks = [
  textBlock,
  formulaBlock,
  trapBlock,
  stepsBlock,
  exampleBlock,
  figureBlock,
  motionGraphBlock,
  goalBlock,
  askBlock,
] as const;

export const blockSchema = z.discriminatedUnion("kind", [blocks[0].schema, ...blocks.slice(1).map((block) => block.schema)]);
export type LessonBlock = BlockData<z.infer<typeof blockSchema>>;
export type BlockKind = LessonBlock["kind"];
export type BlockOf<K extends BlockKind> = Extract<LessonBlock, { kind: K }>;

const registry = new Map(blocks.map((block) => [block.schema.shape.kind.value, block] as const));

/** The key comes from the same literal schema as the callbacks' argument. */
export function definitionFor(block: LessonBlock) {
  const definition = registry.get(block.kind)! as BlockOptions<LessonBlock>;
  return {
    name: definition.name,
    clean: () => definition.clean?.(block),
    title: () => definition.title(block),
    previewGap: (at: string) => definition.previewGap?.(block, at),
    check: (checks: Parameters<typeof definition.check>[1]) => definition.check(block, checks),
    fields: (diff: Parameters<typeof definition.fields>[1]) => definition.fields(block, diff),
  };
}

export function readBlock(kind: unknown, raw: Record<string, unknown>): LessonBlock | null {
  const definition = typeof kind === "string" && registry.get(kind as BlockKind);
  if (!definition) return null;
  const block = definition.read(raw);
  return typeof raw.id === "string" && raw.id ? { id: raw.id, ...block } : block;
}
