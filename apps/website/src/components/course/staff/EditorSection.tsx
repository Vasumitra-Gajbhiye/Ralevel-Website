"use client";

import type { SectionBody } from "@/lib/course/content/types";
import type { FigureId, LessonBlock } from "@/lib/course/lessons/types";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  BLOCK_KINDS,
  FIGURES,
  blankBlock,
  blankGraph,
  blankPredictionChoice,
  blankStep,
  blankWrite,
  blockName,
  blockTitle,
  insertAt,
  moveItem,
  newBlockId,
  removeAt,
  type BlockKind,
} from "./editor-model";
import { CheckField, Confirm, Fieldset, GraphNumbers, Group, Items, Moves, NumberField, Note, SelectField, TextField, useFocusAfter } from "./EditorFields";
import { secondary } from "./ui";

const MATHS = "Put maths between $ signs, such as $v = u + at$.";

const keyOf = (block: LessonBlock, index: number) => block.id ?? `#${index}`;

export default function EditorSection({
  body,
  onChange,
  linked,
}: {
  body: SectionBody;
  onChange: (body: SectionBody) => void;
  /** Questions that link to each block ID. */
  linked: Record<string, string[]>;
}) {
  const focusAfter = useFocusAfter();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<number | null>(null);
  const { blocks } = body;

  const setBlocks = (next: LessonBlock[]) => onChange({ ...body, blocks: next });
  const toggle = (key: string, on: boolean) =>
    setOpen((was) => {
      const next = new Set(was);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const add = (kind: BlockKind) => {
    const taken = blocks.flatMap((b) => b.id ?? []);
    // Math.random is fine here: the ID only has to be unlikely to repeat inside one section.
    const block = blankBlock(kind, newBlockId(kind, taken, (n) => Math.floor(Math.random() * n)));
    setBlocks(insertAt(blocks, blocks.length, block));
    toggle(keyOf(block, blocks.length), true);
    focusAfter(`block.${blocks.length}`);
  };

  const remove = (i: number) => {
    setBlocks(removeAt(blocks, i));
    focusAfter(blocks.length > 1 ? `blockhead.${Math.min(i, blocks.length - 2)}` : "blocks:add");
  };

  const asked = asking === null ? null : blocks[asking];
  const askedLinks = (asked?.id && linked[asked.id]) || [];

  return (
    <div className="space-y-4">
      {body.opening !== undefined && (
        <Group title="Opening question" note="The question the whole lesson starts with">
          <TextField
            label="Opening question"
            hint="A question students can answer by the end of the lesson. Only the first section has one."
            rows={3}
            value={body.opening}
            onChange={(v) => onChange({ ...body, opening: v })}
            focusKey="opening"
          />
        </Group>
      )}

      <Group title="Full notes" note={`${blocks.length} ${blocks.length === 1 ? "block" : "blocks"}`} defaultOpen>
        {blocks.length === 0 && <Note>No blocks yet. Add a text block to start the explanation.</Note>}
        <ol className="space-y-3">
          {blocks.map((block, i) => {
            const key = keyOf(block, i);
            const isOpen = open.has(key);
            const links = (block.id && linked[block.id]) || [];
            const title = blockTitle(block);
            return (
              <li key={key} className="rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-2 sm:pl-3">
                  <button
                    type="button"
                    data-focus={`blockhead.${i}`}
                    aria-expanded={isOpen}
                    onClick={() => toggle(key, !isOpen)}
                    className="flex min-h-11 min-w-0 flex-1 basis-52 items-center gap-2 rounded-lg px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
                  >
                    <ChevronDown aria-hidden size={16} className={`shrink-0 text-slate-400 motion-safe:transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-900">
                        {i + 1}. {blockName(block.kind)}
                        {links.length > 0 && <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">Linked</span>}
                      </span>
                      {title && <span className="block truncate text-sm text-slate-500">{title}</span>}
                    </span>
                  </button>
                  <Moves
                    base={`blockmove.${i}`}
                    index={i}
                    count={blocks.length}
                    name={`block ${i + 1}`}
                    onMove={(to) => {
                      setBlocks(moveItem(blocks, i, to));
                      const dir = to < i ? "up" : "down";
                      const edge = dir === "up" ? to === 0 : to === blocks.length - 1;
                      focusAfter(`blockmove.${to}:${edge ? (dir === "up" ? "down" : "up") : dir}`);
                    }}
                    onRemove={() => (links.length ? setAsking(i) : remove(i))}
                  />
                </div>
                {isOpen && (
                  <div className="space-y-5 border-t border-slate-100 p-4 sm:px-5">
                    {links.length > 0 && (
                      <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
                        Questions link to this block, so it keeps its link ID{" "}
                        <code className="break-all font-mono text-xs">{block.id}</code>. {links.length === 1 ? "1 question links" : `${links.length} questions link`} here.
                      </p>
                    )}
                    <BlockFields block={block} focusKey={`block.${i}`} base={`block.${i}`} onChange={(next) => setBlocks(blocks.map((b, j) => (j === i ? next : b)))} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <Fieldset legend="Add a block" hint="It goes at the end. Use Up and Down to move it.">
          <div className="flex flex-wrap gap-2">
            {BLOCK_KINDS.map(({ kind, name, hint }) => (
              <button key={kind} type="button" className={secondary} data-focus={kind === "text" ? "blocks:add" : undefined} title={hint} onClick={() => add(kind)}>
                {name}
              </button>
            ))}
          </div>
        </Fieldset>
      </Group>

      <Group title="Quick revision" note="Short points, a watch-out and a recall question">
        <Fieldset legend="Points" hint="Relationships with their conditions and units. Aim for at least three.">
          <Items
            base="quick.points"
            items={body.quick.points}
            onChange={(points) => onChange({ ...body, quick: { ...body.quick, points } })}
            blank={() => ""}
            itemName="Point"
            addLabel="Add a point"
            min={1}
            max={12}
            render={(point, _i, set, focusKey) => <TextField label="Point" hint={MATHS} rows={2} value={point} onChange={set} focusKey={focusKey} />}
          />
        </Fieldset>
        <TextField
          label="Watch out"
          hint="The one mistake students most often make here."
          rows={2}
          value={body.quick.trap}
          onChange={(trap) => onChange({ ...body, quick: { ...body.quick, trap } })}
        />
        <TextField
          label="Recall question"
          hint="Something to answer from memory."
          rows={2}
          value={body.quick.recall.prompt}
          onChange={(prompt) => onChange({ ...body, quick: { ...body.quick, recall: { ...body.quick.recall, prompt } } })}
        />
        <TextField
          label="Recall answer"
          rows={2}
          value={body.quick.recall.answer}
          onChange={(answer) => onChange({ ...body, quick: { ...body.quick, recall: { ...body.quick.recall, answer } } })}
        />
        <CheckField
          checked={!!body.quick.figure}
          label="Show one figure in quick revision"
          onChange={(on) => {
            const { figure: _gone, ...quick } = body.quick;
            onChange({ ...body, quick: on ? { ...quick, figure: { figure: "journey", caption: "" } } : quick });
          }}
        />
        {body.quick.figure && (
          <Fieldset legend="Figure" hint="One picture to revise from. It mustn’t show the answer to the recall question.">
            <SelectField
              label="Figure"
              value={body.quick.figure.figure}
              onChange={(figure) => onChange({ ...body, quick: { ...body.quick, figure: { ...body.quick.figure!, figure: figure as FigureId } } })}
              options={FIGURES.map((f) => ({ value: f.id, label: f.name }))}
            />
            <TextField
              label="Caption"
              hint="Says what to notice in the figure."
              rows={2}
              value={body.quick.figure.caption}
              onChange={(caption) => onChange({ ...body, quick: { ...body.quick, figure: { ...body.quick.figure!, caption } } })}
            />
          </Fieldset>
        )}
      </Group>

      <Confirm
        open={asking !== null}
        onOpenChange={(o) => !o && setAsking(null)}
        title="Questions link to this block"
        description={
          <>
            <p>
              {askedLinks.length === 1 ? "1 question points" : `${askedLinks.length} questions point`} at this block. If you remove it, they can’t be sent for review until they link somewhere else.
            </p>
            <p className="break-words font-mono text-xs">{askedLinks.join(", ")}</p>
          </>
        }
        confirm="Remove the block"
        onConfirm={() => {
          if (asking !== null) remove(asking);
          setAsking(null);
        }}
      />
    </div>
  );
}

/* --------------------------------- One block -------------------------------- */

function BlockFields({ block, onChange, base, focusKey }: { block: LessonBlock; onChange: (block: LessonBlock) => void; base: string; focusKey: string }) {
  const patch = (changes: Record<string, unknown>) => onChange({ ...block, ...changes } as LessonBlock);
  switch (block.kind) {
    case "text":
      return <TextField label="Text" hint={`${MATHS} A blank line starts a new paragraph.`} rows={9} value={block.md} onChange={(md) => patch({ md })} focusKey={focusKey} />;
    case "formula":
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
    case "trap":
      return (
        <>
          <TextField label="Title" hint="Name the mistake." value={block.title} onChange={(title) => patch({ title })} focusKey={focusKey} />
          <TextField label="What goes wrong and why" hint={MATHS} rows={5} value={block.md} onChange={(md) => patch({ md })} />
        </>
      );
    case "steps":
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
    case "example": {
      const { graph } = block;
      return (
        <>
          <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} focusKey={focusKey} />
          <TextField label="The question" hint={MATHS} rows={4} value={block.question} onChange={(question) => patch({ question })} />
          <CheckField
            checked={!!graph}
            label="This example has a graph"
            onChange={(on) => {
              const { graph: _gone, ...rest } = block;
              onChange(on ? { ...rest, graph: blankGraph() } : rest);
            }}
          />
          {graph && <GraphNumbers graph={graph} onChange={(g) => patch({ graph: g })} />}
          <Fieldset legend="Working">
            <StepList base={`${base}.steps`} steps={block.steps} onChange={(steps) => patch({ steps })} />
          </Fieldset>
          <TextField label="Final answer" rows={2} value={block.answer} onChange={(answer) => patch({ answer })} />
        </>
      );
    }
    case "figure":
      return (
        <>
          <SelectField label="Figure" value={block.figure} onChange={(figure) => patch({ figure })} options={FIGURES.map((f) => ({ value: f.id, label: f.name }))} focusKey={focusKey} />
          <TextField label="Caption" hint="Says what to notice in the figure." rows={2} value={block.caption} onChange={(caption) => patch({ caption })} />
        </>
      );
    case "motion-graph": {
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
    case "goal": {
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
    case "ask":
      return (
        <>
          <Note>Students think about this before opening the answer. Nothing is typed, marked or saved.</Note>
          <TextField label="Question" hint={MATHS} rows={3} value={block.prompt} onChange={(prompt) => patch({ prompt })} focusKey={focusKey} />
          <TextField label="Answer" hint={MATHS} rows={4} value={block.answer} onChange={(answer) => patch({ answer })} />
        </>
      );
  }
}

function StepList({ base, steps, onChange }: { base: string; steps: readonly { title: string; md: string }[]; onChange: (steps: { title: string; md: string }[]) => void }) {
  return (
    <Items
      base={base}
      items={steps}
      onChange={onChange}
      blank={blankStep}
      itemName="Step"
      addLabel="Add a step"
      min={1}
      max={12}
      render={(step, _i, set, focusKey) => (
        <>
          <TextField label="Title" value={step.title} onChange={(title) => set({ ...step, title })} focusKey={focusKey} />
          <TextField label="Working" hint={MATHS} rows={3} value={step.md} onChange={(md) => set({ ...step, md })} />
        </>
      )}
    />
  );
}
