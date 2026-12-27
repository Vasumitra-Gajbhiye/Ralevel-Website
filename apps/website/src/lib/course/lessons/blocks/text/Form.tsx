import { TextField } from "@/components/course/staff/EditorFields";
import { MATHS, type FormProps } from "../form";

export default function Form({ block, patch, focusKey }: FormProps<"text">) {
  return <TextField label="Text" hint={`${MATHS} A blank line starts a new paragraph.`} rows={9} value={block.md} onChange={(md) => patch({ md })} focusKey={focusKey} />;
}
