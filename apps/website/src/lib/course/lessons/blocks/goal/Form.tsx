import { TextField, Note } from "@/components/course/staff/EditorFields";
import type { FormProps } from "../form";

export default function Form({ block, patch, onChange, focusKey }: FormProps<"goal">) {
  const optional = (key: "scope" | "done", value: string) => {
    const { [key]: _gone, ...rest } = block;
    onChange(value ? { ...rest, [key]: value } : rest);
  };
  return (
    <>
      <Note>Starts one part of the section. Every block up to the next part belongs to it. Give it an ID, so the list of parts can link to it.</Note>
      <TextField label="Title" hint="What the student does here, in a few words." value={block.title} onChange={(title) => patch({ title })} focusKey={focusKey} />
      <TextField label="How big it is (optional)" hint="Plain words, such as “One graph and one question”. Never minutes." value={block.scope ?? ""} onChange={(scope) => optional("scope", scope)} />
      <TextField
        label="Where it ends (optional)"
        hint="What this part covered. Shown at a place to stop. It must not say the student has understood it."
        rows={2}
        value={block.done ?? ""}
        onChange={(done) => optional("done", done)}
      />
    </>
  );
}
