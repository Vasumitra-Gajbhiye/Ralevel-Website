import { Items, TextField } from "@/components/course/staff/EditorFields";
import type { BlockKind, BlockOf } from "./index";
import { blankStep } from "./shared";

export type FormProps<K extends BlockKind> = {
  block: BlockOf<K>;
  base: string;
  focusKey: string;
  onChange: (block: BlockOf<K>) => void;
  patch: (changes: Partial<BlockOf<K>>) => void;
};

export const MATHS = "Put maths between $ signs, such as $v = u + at$.";

export function StepList({ base, steps, onChange }: { base: string; steps: readonly { title: string; md: string }[]; onChange: (steps: { title: string; md: string }[]) => void }) {
  return (
    <Items
      base={base}
      items={steps}
      onChange={onChange}
      blank={blankStep}
      itemName="Step"
      addLabel="Add a step"
      min={1}
      max={12}
      render={(step, _i, set, focusKey) => (
        <>
          <TextField label="Title" value={step.title} onChange={(title) => set({ ...step, title })} focusKey={focusKey} />
          <TextField label="Working" hint={MATHS} rows={3} value={step.md} onChange={(md) => set({ ...step, md })} />
        </>
      )}
    />
  );
}
