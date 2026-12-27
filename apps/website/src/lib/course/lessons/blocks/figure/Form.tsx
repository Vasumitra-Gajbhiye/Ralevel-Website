import { TextField, SelectField } from "@/components/course/staff/EditorFields";
import PictureField from "@/components/course/staff/PictureField";
import { FIGURES, type FigureId, type LessonDrawing } from "./index";
import type { FormProps } from "../form";

export function FigurePicker({ value, change, focusKey }: { value: LessonDrawing; change: (value: LessonDrawing) => void; focusKey?: string }) {
  return (
    <>
      <SelectField label="Figure" value={typeof value === "string" ? value : "record"}
        onChange={(v) => change(v === "record" ? { id: "", revision: 1 } : v as FigureId)}
        options={[...FIGURES.map((f) => ({ value: f.id, label: f.name })), { value: "record", label: "Saved figure" }]} focusKey={focusKey} />
      {typeof value !== "string" && <PictureField notes value={value} change={(v) => v && change(v)} />}
    </>
  );
}

export default function Form({ block, patch, focusKey }: FormProps<"figure">) {
  return (
    <>
      <FigurePicker value={block.figure} change={(figure) => patch({ figure })} focusKey={focusKey} />
      <TextField label="Caption" hint="Says what to notice in the figure." rows={2} value={block.caption} onChange={(caption) => patch({ caption })} />
    </>
  );
}
