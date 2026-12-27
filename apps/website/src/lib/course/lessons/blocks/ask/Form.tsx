import { TextField, Note } from "@/components/course/staff/EditorFields";
import { MATHS, type FormProps } from "../form";

export default function Form({ block, patch, focusKey }: FormProps<"ask">) {
  return (
    <>
      <Note>Students think about this before opening the answer. Nothing is typed, marked or saved.</Note>
      <TextField label="Question" hint={MATHS} rows={3} value={block.prompt} onChange={(prompt) => patch({ prompt })} focusKey={focusKey} />
      <TextField label="Answer" hint={MATHS} rows={4} value={block.answer} onChange={(answer) => patch({ answer })} />
    </>
  );
}
