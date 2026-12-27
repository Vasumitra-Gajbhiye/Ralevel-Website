import { TextField } from "@/components/course/staff/EditorFields";
import type { FormProps } from "../form";

export default function Form({ block, patch, focusKey }: FormProps<"formula">) {
  return (
    <>
      <TextField
        label="Formula"
        hint={`Write maths without $ signs, such as v = u + at or s = \\frac{(u+v)}{2}t.`}
        rows={2}
        value={block.tex}
        onChange={(tex) => patch({ tex })}
        focusKey={focusKey}
        mono
      />
      <TextField label="When it applies" hint="The conditions, and what each letter stands for with its unit." rows={3} value={block.condition} onChange={(condition) => patch({ condition })} />
    </>
  );
}
