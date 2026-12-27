import { TextField } from "@/components/course/staff/EditorFields";
import { MATHS, type FormProps } from "../form";

export default function Form({ block, patch, focusKey }: FormProps<"trap">) {
  return (
    <>
      <TextField label="Title" hint="Name the mistake." value={block.title} onChange={(title) => patch({ title })} focusKey={focusKey} />
      <TextField label="What goes wrong and why" hint={MATHS} rows={5} value={block.md} onChange={(md) => patch({ md })} />
    </>
  );
}
