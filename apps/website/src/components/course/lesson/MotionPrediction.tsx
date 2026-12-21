"use client";

import { formatValue } from "@/lib/course/motion-graph";
import { useId, useRef, useState } from "react";

// For the lesson's first graph: +6 to −2 m/s in 4 s. Each wrong choice is a
// real mix-up, so each has its own reply. Nothing here is recorded.
const CHOICES: { value: number; reply: string }[] = [
  {
    value: -2,
    reply:
      "−2 is the gradient, (−2 − 6) ÷ 4, which is the acceleration in m s⁻². Displacement is the area: 9 m forwards, then 1 m back.",
  },
  {
    value: 8,
    reply:
      "The first 3 seconds add 9 m. In the final second the velocity is below zero, so the object comes back 1 m.",
  },
  {
    value: 9,
    reply:
      "9 m is how far it gets in the first 3 seconds. In the final second the velocity is below zero, so it comes back 1 m.",
  },
  {
    value: 10,
    reply:
      "10 m is the distance. In the final second the velocity is below zero, so the object is moving backwards. Displacement has a direction, so that metre counts as −1: 9 − 1 = 8.",
  },
];

export const PREDICTION_ANSWER = 8;
export const predictionReply = (value: number) => CHOICES.find((c) => c.value === value)?.reply;

export default function MotionPrediction({ onDone }: { onDone: (choice: number | null) => void }) {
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
          Predict first. What is its displacement after 4 s?
        </legend>
        <div className="mt-3 grid grid-cols-2 gap-2 md2:grid-cols-4 xl:grid-cols-2">
          {CHOICES.map(({ value }, index) => (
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
          Choose an answer first, or skip to the graph.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-5">
        <button className="inline-flex min-h-12 items-center rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800">
          Check
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline"
          onClick={() => onDone(null)}
        >
          Skip to the graph
        </button>
      </div>
    </form>
  );
}
