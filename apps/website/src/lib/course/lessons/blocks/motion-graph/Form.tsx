import { TextField, Fieldset, GraphNumbers, Items, NumberField, Note } from "@/components/course/staff/EditorFields";
import { blankPredictionChoice } from "./index";
import type { FormProps } from "../form";

export default function Form({ block, patch, base, focusKey }: FormProps<"motion-graph">) {
  const { prediction: p } = block;
  const setP = (changes: Record<string, unknown>) => patch({ prediction: { ...p, ...changes } });
  return (
    <>
      <Note>Students predict first, then change the graph. The right answer is the displacement, in metres.</Note>
      <GraphNumbers graph={block.graph} onChange={(graph) => patch({ graph })} />
      <TextField label="The motion in words" rows={2} value={p.intro} onChange={(intro) => setP({ intro })} focusKey={focusKey} />
      <TextField label="Question to answer first" rows={2} value={p.question} onChange={(question) => setP({ question })} />
      <NumberField label="Right answer (m)" hint="It must match one of the choices below." value={p.answer} onChange={(answer) => setP({ answer })} />
      <Fieldset legend="Choices" hint="Each wrong choice shows a real mix-up, so each gets its own reply.">
        <Items
          base={`${base}.choices`}
          items={p.choices}
          onChange={(choices) => setP({ choices })}
          blank={blankPredictionChoice}
          itemName="Choice"
          addLabel="Add a choice"
          min={2}
          max={6}
          render={(c, _i, set, key) => (
            <>
              <NumberField label="Value (m)" value={c.value} onChange={(value) => set({ ...c, value: value as number })} focusKey={key} />
              <TextField label="Reply" rows={3} value={c.reply} onChange={(reply) => set({ ...c, reply })} />
            </>
          )}
        />
      </Fieldset>
      <Fieldset legend="What to try next" hint="Set the end velocity to a value that makes distance equal displacement.">
        <NumberField label="End velocity to try (m s⁻¹)" value={p.next.end} onChange={(end) => setP({ next: { ...p.next, end } })} />
        <TextField label="Prompt" rows={2} value={p.next.prompt} onChange={(prompt) => setP({ next: { ...p.next, prompt } })} />
        <TextField label="What students see when they get there" rows={2} value={p.next.done} onChange={(done) => setP({ next: { ...p.next, done } })} />
      </Fieldset>
      <TextField
        label="Offer the calculation (optional)"
        hint="The words that open it, such as “Where did 9 and 1 come from?”. The sums are worked out from the graph. Leave empty to offer none."
        value={p.working ?? ""}
        onChange={(working) => {
          const { working: _gone, ...rest } = p;
          patch({ prediction: working ? { ...rest, working } : rest });
        }}
      />
    </>
  );
}
