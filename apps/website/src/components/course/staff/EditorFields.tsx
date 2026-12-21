"use client";

// Small form pieces for the staff editor. Every control has a visible label,
// a 44px target and room to breathe.

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { MotionGraph } from "@/lib/course/lessons/types";
import { ChevronDown } from "lucide-react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { insertAt, moveItem, numberText, parseNumber, removeAt } from "./editor-model";
import { input, secondary } from "./ui";

const field = `${input} scroll-mb-40`;
const labelClass = "block text-sm font-medium text-slate-900";
const hintClass = "mt-0.5 text-xs leading-relaxed text-slate-500";

/** Lets a list say where focus should land after it changes. */
export const FocusContext = createContext<(key: string) => void>(() => {});
export const useFocusAfter = () => useContext(FocusContext);

/* --------------------------------- Fields --------------------------------- */

type Common = { label: string; hint?: ReactNode; focusKey?: string; className?: string };

export function TextField({
  label,
  hint,
  value,
  onChange,
  rows,
  focusKey,
  className = "",
  placeholder,
  mono,
}: Common & { value: string; onChange: (value: string) => void; rows?: number; placeholder?: string; mono?: boolean }) {
  const id = useId();
  const props = {
    id,
    value,
    placeholder,
    "data-focus": focusKey,
    "aria-describedby": hint ? `${id}-hint` : undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    className: `${field} ${mono ? "font-mono" : ""}`,
  };
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
      <div className="mt-1.5">{rows ? <textarea {...props} rows={rows} className={`${props.className} resize-y leading-relaxed`} /> : <input type="text" {...props} />}</div>
    </div>
  );
}

/**
 * Holds what is typed, so "-", "0." and "1e-3" survive on the way to a number.
 * An empty or unfinished box gives undefined, which leaves the number out.
 */
export function NumberField({
  label,
  hint,
  value,
  onChange,
  focusKey,
  className = "",
}: Common & { value: number | undefined; onChange: (value: number | undefined) => void }) {
  const id = useId();
  const [text, setText] = useState(() => numberText(value));
  // Typed text stays while it still means the same number. Anything else shows the real value.
  const shown = parseNumber(text) === value ? text : numberText(value);
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={shown}
        data-focus={focusKey}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseNumber(e.target.value));
        }}
        className={`${field} mt-1.5 tabular-nums`}
      />
    </div>
  );
}

export function SelectField({
  label,
  hint,
  value,
  onChange,
  options,
  empty,
  focusKey,
  className = "",
}: Common & { value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; empty?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
      <select
        id={id}
        value={value}
        data-focus={focusKey}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`${field} mt-1.5`}
      >
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CheckField({
  label,
  hint,
  checked,
  onChange,
  disabled,
  type = "checkbox",
  name,
  focusKey,
}: {
  label: ReactNode;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  type?: "checkbox" | "radio";
  name?: string;
  focusKey?: string;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl py-2 text-sm text-slate-800 ${disabled ? "cursor-default opacity-70" : ""}`}
    >
      <input
        id={id}
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        data-focus={focusKey}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
      />
      <span className="min-w-0">
        {label}
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

/* --------------------------------- Layout --------------------------------- */

/** A group of fields that opens and closes. */
export function Group({ title, note, defaultOpen = false, children }: { title: string; note?: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group/group rounded-2xl border border-slate-200 bg-white">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-slate-900">{title}</span>
          {note && <span className="block text-sm text-slate-500">{note}</span>}
        </span>
        <ChevronDown aria-hidden size={18} className="shrink-0 text-slate-400 group-open/group:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="space-y-6 border-t border-slate-100 px-4 pb-6 pt-5 sm:px-5">{children}</div>
    </details>
  );
}

/** A card inside a group, with a heading and optional controls. */
export function Row({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm leading-relaxed text-slate-600">{children}</p>;
}

/* --------------------------------- Buttons -------------------------------- */

const small = `${secondary} min-w-11 px-3`;

/** Up, down and remove, each with a clear name for screen readers. */
export function Moves({
  base,
  index,
  count,
  name,
  onMove,
  onRemove,
  canRemove = true,
}: {
  base: string;
  index: number;
  count: number;
  name: string;
  onMove: (to: number) => void;
  onRemove: () => void;
  canRemove?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" data-focus={`${base}:up`} className={small} disabled={index === 0} aria-label={`Move ${name} up`} onClick={() => onMove(index - 1)}>
        Up
      </button>
      <button type="button" data-focus={`${base}:down`} className={small} disabled={index === count - 1} aria-label={`Move ${name} down`} onClick={() => onMove(index + 1)}>
        Down
      </button>
      <button type="button" data-focus={`${base}:remove`} className={small} disabled={!canRemove} aria-label={`Remove ${name}`} onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

/**
 * A list someone can add to, remove from and put in order. After a change,
 * focus goes to the item that was just added or moved.
 */
export function Items<T>({
  base,
  items,
  onChange,
  blank,
  render,
  itemName,
  addLabel,
  min = 0,
  max = 99,
  empty,
}: {
  base: string;
  items: readonly T[];
  onChange: (items: T[]) => void;
  blank: () => T;
  render: (item: T, index: number, set: (item: T) => void, focusKey: string) => ReactNode;
  itemName: string;
  addLabel: string;
  min?: number;
  max?: number;
  empty?: string;
}) {
  const focusAfter = useFocusAfter();
  const at = (i: number) => `${base}.${i}`;
  return (
    <div className="space-y-4">
      {items.length === 0 && empty && <Note>{empty}</Note>}
      {items.map((item, i) => (
        <Row
          key={i}
          title={`${itemName} ${i + 1}`}
          actions={
            <Moves
              base={at(i)}
              index={i}
              count={items.length}
              name={`${itemName.toLowerCase()} ${i + 1}`}
              canRemove={items.length > min}
              onMove={(to) => {
                onChange(moveItem(items, i, to));
                const dir = to < i ? "up" : "down";
                const edge = dir === "up" ? to === 0 : to === items.length - 1;
                focusAfter(`${at(to)}:${edge ? (dir === "up" ? "down" : "up") : dir}`);
              }}
              onRemove={() => {
                onChange(removeAt(items, i));
                focusAfter(items.length > 1 ? at(Math.min(i, items.length - 2)) : `${base}:add`);
              }}
            />
          }
        >
          {render(item, i, (next) => onChange(items.map((x, j) => (j === i ? next : x))), at(i))}
        </Row>
      ))}
      <button
        type="button"
        data-focus={`${base}:add`}
        className={secondary}
        disabled={items.length >= max}
        onClick={() => {
          onChange(insertAt(items, items.length, blank()));
          focusAfter(at(items.length));
        }}
      >
        {addLabel}
      </button>
    </div>
  );
}

/* --------------------------------- Dialog --------------------------------- */

export function Confirm({
  open,
  onOpenChange,
  title,
  description,
  confirm,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirm: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-sm text-slate-600">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11">Keep it</AlertDialogCancel>
          <AlertDialogAction className="min-h-11" onClick={onConfirm}>
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function Fieldset({ legend, hint, children }: { legend: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-medium text-slate-900">{legend}</legend>
      {hint && <p className={`${hintClass} -mt-1`}>{hint}</p>}
      {children}
    </fieldset>
  );
}

/** Start, end and duration of a straight-line velocity–time graph. */
export function GraphNumbers({ graph, onChange }: { graph: MotionGraph; onChange: (graph: MotionGraph) => void }) {
  const change = (key: keyof MotionGraph) => (v: number | undefined) => onChange({ ...graph, [key]: v } as MotionGraph);
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <NumberField label="Start velocity (m s⁻¹)" value={graph.start} onChange={change("start")} />
      <NumberField label="End velocity (m s⁻¹)" value={graph.end} onChange={change("end")} />
      <NumberField label="Duration (s)" value={graph.duration} onChange={change("duration")} />
    </div>
  );
}
