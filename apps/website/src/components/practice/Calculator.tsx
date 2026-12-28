"use client";

import { PiBackspace } from "react-icons/pi";
import { evaluate, formatResult } from "@/lib/course/practice/calculator";
import { useId, useRef, useState } from "react";

type Key = { label: string; insert: string; spoken?: string };

const key = (label: string, insert = label, spoken?: string): Key => ({ label, insert, spoken });

const KEYS: Key[] = [
  key("7"), key("8"), key("9"), key("÷", "÷", "divided by"), key("√", "√(", "square root"),
  key("4"), key("5"), key("6"), key("×", "×", "times"), key("x²", "²", "squared"),
  key("1"), key("2"), key("3"), key("−", "−", "minus"), key("(", "(", "open bracket"),
  key("0"), key("."), key("EXP", "×10^", "times ten to the power"), key("+", "+", "plus"), key(")", ")", "close bracket"),
  key("sin", "sin("), key("cos", "cos("), key("tan", "tan("),
];

const keyClass =
  "min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-0 text-sm font-medium tabular-nums text-slate-800 hover:border-sky-300 hover:bg-sky-50";

type Shown = { ok: true; text: string } | { ok: false } | null;

/** Inline calculator panel; angles are in degrees. */
export default function Calculator({ onUse }: { onUse: (value: string) => void }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // Tracked ourselves so key taps never need to focus the input.
  const caret = useRef({ start: 0, end: 0 });
  const [text, setText] = useState("");
  const [shown, setShown] = useState<Shown>(null);

  function remember() {
    const input = inputRef.current;
    if (input) caret.current = { start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0 };
  }

  function edit(next: string, at: number) {
    caret.current = { start: at, end: at };
    setText(next);
    setShown(null);
    const input = inputRef.current;
    if (input && document.activeElement === input) {
      requestAnimationFrame(() => input.setSelectionRange(at, at));
    }
  }

  function insert(value: string) {
    const { start, end } = caret.current;
    edit(text.slice(0, start) + value + text.slice(end), start + value.length);
  }

  function remove() {
    const { start, end } = caret.current;
    if (start !== end) edit(text.slice(0, start) + text.slice(end), start);
    else if (start > 0) edit(text.slice(0, start - 1) + text.slice(start), start - 1);
  }

  function run() {
    const result = evaluate(text);
    setShown(result.ok ? { ok: true, text: formatResult(result.value) } : { ok: false });
  }

  // Keep focus where it is (or off the input) when a key is tapped.
  const keepFocus = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div className="w-full min-w-0 max-w-[280px] text-slate-700">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        Calculation
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={text}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(event) => {
          setText(event.target.value);
          setShown(null);
          remember();
        }}
        onSelect={remember}
        onFocus={() => {
          const { start, end } = caret.current;
          inputRef.current?.setSelectionRange(start, end);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          run();
        }}
        className="mt-1 h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-base tabular-nums text-slate-900 focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
      />

      <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
        <p role="status">
          {shown?.ok && <span className="text-lg font-semibold tabular-nums text-slate-900">= {shown.text}</span>}
          {shown && !shown.ok && <span className="text-sm">Check the calculation.</span>}
        </p>
        {shown?.ok && (
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => onUse(shown.text)}
            className="min-h-11 rounded-xl px-2 text-sm font-medium text-sky-700 hover:underline"
          >
            Use this answer
          </button>
        )}
      </div>

      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            aria-label={k.spoken}
            onMouseDown={keepFocus}
            onClick={() => insert(k.insert)}
            className={keyClass}
          >
            {k.label}
          </button>
        ))}
        <button
          type="button"
          aria-label="clear"
          onMouseDown={keepFocus}
          onClick={() => edit("", 0)}
          className={keyClass}
        >
          C
        </button>
        <button
          type="button"
          aria-label="delete"
          onMouseDown={keepFocus}
          onClick={remove}
          className={keyClass}
        >
          <PiBackspace aria-hidden size={20} className="mx-auto" />
        </button>
        <button
          type="button"
          aria-label="equals"
          onMouseDown={keepFocus}
          onClick={run}
          className="col-span-5 min-h-11 rounded-xl border border-sky-200 bg-sky-50 text-base font-semibold text-sky-800 hover:border-sky-300 hover:bg-sky-100"
        >
          =
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-600">Angles in degrees</p>
    </div>
  );
}
