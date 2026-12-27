import { TextField, SelectField } from "@/components/course/staff/EditorFields";
import { FIGURES, type FigureId } from "./index";
import type { FormProps } from "../form";

export default function Form({ block, patch, focusKey }: FormProps<"figure">) {
  return (
    <>
      <SelectField label="Figure" value={block.figure} onChange={(figure) => patch({ figure: figure as FigureId })} options={FIGURES.map((f) => ({ value: f.id, label: f.name }))} focusKey={focusKey} />
      <TextField label="Caption" hint="Says what to notice in the figure." rows={2} value={block.caption} onChange={(caption) => patch({ caption })} />
    </>
  );
}
