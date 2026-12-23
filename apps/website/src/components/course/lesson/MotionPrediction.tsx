"use client";

import type { GraphPrediction } from "@/lib/course/lessons/types";
import { formatValue } from "@/lib/course/motion-graph";
import { useId, useRef, useState } from "react";

/** Nothing here is recorded. */
export default function MotionPrediction({
  question,
  choices,
  onDone,
}: Pick<GraphPrediction, "question" | "choices"> & { onDone: (choice: number | null) => void }) {
  const name = useId();
  const [choice, setChoice] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (choice !== null) return onDone(choice);
        setMissing(true);
        first.current?.focus();
      }}
    >
      <fieldset>
        <legend className="font-semibold leading-snug text-slate-900">
          Predict first. {question}
        </legend>
        <div className="mt-3 grid grid-cols-2 gap-2 md2:grid-cols-4 xl:grid-cols-2">
          {choices.map(({ value }, index) => (
            <label
              key={value}
              className={
                "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 font-medium tabular-nums text-slate-900 focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2 " +
                (choice === value ? "border-sky-700 bg-sky-50" : "border-slate-200 hover:border-sky-300")
              }
            >
              <input
                ref={index === 0 ? first : undefined}
                type="radio"
                name={name}
                checked={choice === value}
                onChange={() => {
                  setChoice(value);
                  setMissing(false);
                }}
                className="size-4 accent-sky-700 focus-visible:!outline-none"
              />
              {formatValue(value)} m
            </label>
          ))}
        </div>
      </fieldset>
      {missing && (
        <p role="alert" className="mt-2 text-sm text-slate-700">
          Choose a prediction first, or explore without guessing.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-5">
        <button className="inline-flex min-h-12 items-center rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800">
          Check prediction
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline"
          onClick={() => onDone(null)}
        >
          Explore without guessing
        </button>
      </div>
      <p className="mt-1 text-sm text-slate-600">This prediction isn’t marked or saved.</p>
    </form>
  );
}
