import { TextField, CheckField, Fieldset, Items } from "@/components/course/staff/EditorFields";
import { blankWrite } from "./index";
import { MATHS, StepList, type FormProps } from "../form";

export default function Form({ block, patch, onChange, base, focusKey }: FormProps<"steps">) {
  return (
    <>
      <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} focusKey={focusKey} />
      <TextField label="Introduction (optional)" rows={2} value={block.md ?? ""} onChange={(md) => patch({ md })} />
      <CheckField
        checked={!!block.write}
        label="Ask students to write or sketch it first"
        onChange={(on) => {
          const { write: _gone, ...rest } = block;
          onChange(on ? { ...rest, write: blankWrite() } : rest);
        }}
      />
      {block.write && (
        <Fieldset legend="Write first" hint="For a point that asks students to sketch, derive or describe. It is never marked or saved. The steps stay hidden until they ask.">
          <TextField
            label="What to write or sketch"
            hint={MATHS}
            rows={4}
            value={block.write.prompt}
            onChange={(prompt) => patch({ write: { ...block.write!, prompt } })}
          />
          <Items
            base={`${base}.write.check`}
            items={block.write.check}
            onChange={(check) => patch({ write: { ...block.write!, check } })}
            blank={() => ""}
            itemName="Thing to check"
            addLabel="Add something to check"
            min={1}
            max={8}
            render={(item, _i, set, key) => <TextField label="A good answer has" rows={2} value={item} onChange={set} focusKey={key} />}
          />
        </Fieldset>
      )}
      <Fieldset legend="Steps">
        <StepList base={`${base}.steps`} steps={block.steps} onChange={(steps) => patch({ steps })} />
      </Fieldset>
    </>
  );
}
