import type { FigureRef } from "@/lib/course/content/figure";
import { NumberField, TextField } from "./EditorFields";
import Picture from "../figures/Picture";

export default function PictureField({ value, change, notes = false }: {
  value?: FigureRef; change: (v: FigureRef | undefined) => void; notes?: boolean;
}) {
  return (
    <>
      <TextField label={notes ? "Figure ID" : "Picture ID (optional)"} value={value?.id ?? ""}
        onChange={(id) => change(id || notes ? { id, revision: value?.revision ?? 1 } : undefined)} />
      {value && <NumberField label="Figure version" value={value.revision || undefined}
        onChange={(revision) => change({ ...value, revision: revision ?? 0 })} />}
      {value?.id && value.revision > 0 && <Picture picture={value} use={notes ? "notes" : "question"} />}
    </>
  );
}
