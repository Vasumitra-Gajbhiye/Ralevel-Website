"use client";

import CardText, { cardSides } from "@/components/flashcards/CardText";
import { Input } from "@/components/ui/input";
import type { CardChange } from "@/lib/flashcards/diff";
import { fillBlanks } from "@/lib/flashcards/cloze";
import { plainPreview } from "@/lib/flashcards/text";
import { cn } from "@/lib/utils";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import { memo, useDeferredValue, useState, type KeyboardEvent } from "react";
import { ChangeBadge } from "./DeckPreview";
import { switchType, toCard, type EditorCard } from "./editorCards";
import { Field } from "./fields";
import MarkdownField from "./MarkdownField";

type Props = {
  card: EditorCard;
  index: number;
  open: boolean;
  change: CardChange;
  error: string | null;
  onToggle: (id: string) => void;
  onChange: (id: string, update: (card: EditorCard) => EditorCard) => void;
  onDelete: (id: string) => void;
  onAddAfter: (id: string) => void;
};

/** One card: a single line until it's clicked, then its fields and a preview. */
function CardEditor({
  card,
  index,
  open,
  change,
  error,
  onToggle,
  onChange,
  onDelete,
  onAddAfter,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });
  const title = plainPreview(card.type === "basic" ? card.question : fillBlanks(card.text));

  return (
    <li
      ref={setNodeRef}
      id={`card-${card.id}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("bg-white first:rounded-t-xl last:rounded-b-xl", isDragging && "relative z-10 shadow-lg", open && "bg-slate-50/60")}
      onKeyDown={(e: KeyboardEvent) => {
        if (open && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          onAddAfter(card.id);
        }
      }}
    >
      <div className="flex items-center gap-2 px-2">
        <button
          type="button"
          aria-label={`Move card ${index + 1}`}
          className="cursor-grab touch-none p-1 text-slate-300 hover:text-slate-500"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => onToggle(card.id)}
          className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left text-sm"
        >
          <span className="w-6 shrink-0 text-right tabular-nums text-slate-400">{index + 1}</span>
          <span className={cn("min-w-0 flex-1 truncate", title ? "text-slate-900" : "text-slate-400")}>
            {title || "New card"}
          </span>
          {error && <span className="shrink-0 text-xs text-red-600">{error}</span>}
          <ChangeBadge change={change} />
        </button>
        <button
          type="button"
          aria-label={`Delete card ${index + 1}`}
          onClick={() => onDelete(card.id)}
          className="rounded p-1.5 text-slate-300 hover:bg-slate-100 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {open && <CardFields card={card} onChange={(update) => onChange(card.id, update)} />}
    </li>
  );
}

export default memo(CardEditor);

function CardFields({
  card,
  onChange,
}: {
  card: EditorCard;
  onChange: (update: (card: EditorCard) => EditorCard) => void;
}) {
  const [showMore, setShowMore] = useState(Boolean(card.hint || card.explanation || card.tags));
  const preview = useDeferredValue(card);
  const sides = cardSides(toCard(preview));

  const text = (field: "question" | "answer" | "hint" | "text" | "explanation") => ({
    value: card[field],
    onChange: (update: (current: string) => string) =>
      onChange((current) => ({ ...current, [field]: update(current[field]) })),
  });

  return (
    <div className="grid gap-5 px-4 pb-5 pt-1 md:grid-cols-2 md:pl-12">
      <div className="space-y-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
          {(["basic", "cloze"] as const).map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={card.type === type}
              onClick={() => onChange((current) => switchType(current, type))}
              className={cn(
                "rounded-md px-2.5 py-1",
                card.type === type ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
              )}
            >
              {type === "basic" ? "Question & answer" : "Fill in the blank"}
            </button>
          ))}
        </div>

        {card.type === "basic" ? (
          <>
            <MarkdownField label="Question" autoFocus {...text("question")} />
            <MarkdownField label="Answer" {...text("answer")} />
          </>
        ) : (
          <MarkdownField
            label="Text"
            autoFocus
            blanks
            rows={3}
            placeholder="Select a word, then Make blank"
            {...text("text")}
          />
        )}

        {showMore ? (
          <>
            {card.type === "basic" && <MarkdownField label="Hint" rows={1} {...text("hint")} />}
            <MarkdownField label="Explanation" {...text("explanation")} />
            <Field label="Tags">
              <Input
                value={card.tags}
                onChange={(e) => {
                  const tags = e.target.value;
                  onChange((current) => ({ ...current, tags }));
                }}
                placeholder="Separate with commas"
                className="bg-white"
              />
            </Field>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowMore(true)}
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            + {card.type === "basic" ? "Hint, explanation, tags" : "Explanation, tags"}
          </button>
        )}
      </div>

      <div className="min-w-0 space-y-3 self-start rounded-lg border border-slate-200 bg-white p-4 text-sm">
        {sides.front ? (
          <>
            <CardText className="font-medium text-slate-900">{sides.front}</CardText>
            {sides.back && (
              <CardText className="border-t border-slate-100 pt-3 text-slate-700">
                {sides.back}
              </CardText>
            )}
            {preview.explanation && (
              <CardText className="text-slate-500">{preview.explanation}</CardText>
            )}
          </>
        ) : (
          <p className="text-slate-400">Preview. Use $…$ for maths and \ce&#123;H2O&#125; inside it for chemistry.</p>
        )}
      </div>
    </div>
  );
}
