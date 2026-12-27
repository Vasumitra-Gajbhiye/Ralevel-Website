import { z } from "zod";
import type { Field } from "../../content/diff";
import type { MotionGraph } from "./shared";

// Keep authored arrays readable as const without freezing mutable editor data on parse.
export type BlockData<T> = T extends (infer U)[] ? readonly BlockData<U>[] :
  T extends object ? { [K in keyof T]: BlockData<T[K]> } : T;

type Checks = {
  markdown: (field: string, value: string) => void;
  maths: (field: string, tex: string) => void;
  graph: (field: string, graph: MotionGraph) => void;
  problem: (field: string, message: string) => void;
};

type Diff = {
  name: string;
  key: string;
  at: (part: string, label: string, md?: string) => Field[];
};

export type BlockOptions<B> = {
  /** Position in the staff block picker. */
  order: number;
  name: string;
  hint: string;
  idPrefix?: string;
  /** Recover a partial editor draft. An empty object creates a blank block. */
  read: (raw: Record<string, unknown>) => B;
  title: (block: B) => string;
  clean?: (block: B) => void;
  previewGap?: (block: B, at: string) => string | null;
  check: (block: B, checks: Checks) => void;
  fields: (block: B, diff: Diff) => Field[];
};

export function defineBlock<S extends z.ZodObject<{ kind: z.ZodLiteral<string> } & z.ZodRawShape>>(
  schema: S,
  options: BlockOptions<BlockData<z.output<S>>>,
) {
  return { schema, ...options };
}
