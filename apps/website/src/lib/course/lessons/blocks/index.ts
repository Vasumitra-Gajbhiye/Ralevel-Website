import { z } from "zod";
import type { BlockData, BlockOptions } from "./definition";
import * as definitions from "./definitions";

export const blocks = Object.values(definitions).sort((a, b) => a.order - b.order);
const [first, ...rest] = blocks;
export const blockSchema = z.discriminatedUnion("kind", [first.schema, ...rest.map((block) => block.schema)]);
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
