import { TextField, CheckField, Fieldset, GraphNumbers } from "@/components/course/staff/EditorFields";
import { blankGraph } from "../shared";
import { MATHS, StepList, type FormProps } from "../form";

export default function Form({ block, patch, onChange, base, focusKey }: FormProps<"example">) {
  const { graph } = block;
  return (
    <>
      <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} focusKey={focusKey} />
      <TextField label="The question" hint={MATHS} rows={4} value={block.question} onChange={(question) => patch({ question })} />
      <CheckField
        checked={!!graph}
        label="This example has a graph"
        onChange={(on) => {
          const { graph: _gone, ...rest } = block;
          onChange(on ? { ...rest, graph: blankGraph() } : rest);
        }}
      />
      {graph && <GraphNumbers graph={graph} onChange={(g) => patch({ graph: g })} />}
      <Fieldset legend="Working">
        <StepList base={`${base}.steps`} steps={block.steps} onChange={(steps) => patch({ steps })} />
      </Fieldset>
      <TextField label="Final answer" rows={2} value={block.answer} onChange={(answer) => patch({ answer })} />
    </>
  );
}
