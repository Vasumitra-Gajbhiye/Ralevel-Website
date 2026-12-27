"use client";

import type { SectionBody } from "@/lib/course/content/types";
import { FigurePicker } from "@/lib/course/lessons/blocks/figure/Form";
import type { LessonBlock } from "@/lib/course/lessons/types";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  BLOCK_KINDS,
  blankBlock,
  blockName,
  blockTitle,
  insertAt,
  moveItem,
  newBlockId,
  removeAt,
  type BlockKind,
} from "./editor-model";
import { CheckField, Confirm, Fieldset, Group, Items, Moves, Note, TextField, useFocusAfter } from "./EditorFields";
import { input, secondary } from "./ui";

import { BlockFields } from "@/lib/course/lessons/blocks/forms";
import { MATHS } from "@/lib/course/lessons/blocks/form";

const keyOf = (block: LessonBlock, index: number) => block.id ?? `#${index}`;

export default function EditorSection({
  body,
  onChange,
  linked,
  anchors = [],
}: {
  body: SectionBody;
  onChange: (body: SectionBody) => void;
  /** Questions that link to each block ID. */
  linked: Record<string, string[]>;
  anchors?: string[];
}) {
  const focusAfter = useFocusAfter();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<number | null>(null);
  const { blocks } = body;
  const [anchor, setAnchor] = useState("");
  const available = anchors.filter((id) => !blocks.some((block) => block.id === id));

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
    const id = available.includes(anchor) ? anchor : newBlockId(kind, taken, (n) => Math.floor(Math.random() * n));
    const block = blankBlock(kind, id);
    setAnchor("");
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
          {available.length > 0 && (
            <label className="mb-3 block text-sm">
              Link ID for the next block
              <select className={`${input} mt-1`} value={anchor} onChange={(event) => setAnchor(event.target.value)}>
                <option value="">Create a new ID</option>
                {available.map((id) => <option key={id} value={id}>{id} (from the plan)</option>)}
              </select>
            </label>
          )}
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
            <FigurePicker value={body.quick.figure.figure}
              change={(figure) => onChange({ ...body, quick: { ...body.quick, figure: { ...body.quick.figure!, figure } } })} />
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
