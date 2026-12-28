"use client";

import { Skeleton, SkeletonArea } from "@/components/ui/skeleton";
import { repeat } from "@/components/skeletons/blocks";
import Picture from "@/components/course/figures/Picture";
import MotionChart, { ChartValues } from "@/components/course/lesson/MotionChart";
import { Units } from "@/components/course/lesson/Units";
import type { AnswerInput, Feedback, PublicQuestion } from "@/lib/course/practice/types";
import { UNITS } from "@/lib/course/practice/units";
import { PiCalculator, PiCheckBold, PiXBold } from "react-icons/pi";
import dynamic from "next/dynamic";
import { useId, useState } from "react";
import Html from "./Html";
import type { Invalid } from "./usePracticeSession";

/** The same size as the calculator, so the question doesn’t jump when it arrives. */
const CalculatorSkeleton = () => (
  <SkeletonArea label="Loading the calculator" className="w-[280px] max-w-full">
    <Skeleton className="h-4 w-20" />
    <Skeleton className="mt-2 h-11 rounded-xl" />
    <div className="mt-[3.75rem] grid grid-cols-5 gap-1.5">
      {repeat(25, (i) => (
        <Skeleton key={i} className="h-11 rounded-xl" />
      ))}
      <Skeleton className="col-span-5 h-11 rounded-xl" />
    </div>
    <Skeleton className="mt-2 h-4 w-28" />
  </SkeletonArea>
);

const Calculator = dynamic(() => import("./Calculator"), { loading: CalculatorSkeleton });

type Props<F extends PublicQuestion["format"]> = {
  question: Extract<PublicQuestion, { format: F }>;
  answer: AnswerInput;
  /** Marked answers can’t be changed. */
  locked: boolean;
  /** Away being marked, so it can’t change until the reply is back. */
  held?: boolean;
  feedback?: Feedback;
  invalid: Invalid | null;
  onChange: (answer: AnswerInput) => void;
  /** The ID of the question text. */
  labelledBy: string;
  errorId: string;
};

const ring = "focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2";

export function ChoiceAnswer({ question, answer, locked, held, feedback, invalid, onChange, labelledBy, errorId }: Props<"choice">) {
  const name = useId();
  const charts = question.choices.flatMap((c) => c.chart ?? []);
  return (
    <fieldset aria-labelledby={labelledBy} aria-describedby={invalid ? errorId : undefined}>
      <div className={charts.length ? "grid gap-2 sm:grid-cols-2" : "space-y-2"}>
        {question.choices.map(({ id, html, chart, picture }, index) => {
          const chosen = answer.choice === id;
          const right = feedback?.answerChoice === id;
          const wrong = chosen && !!feedback && !feedback.correct;
          return (
            <label
              key={id}
              className={
                `flex min-h-[52px] items-start gap-3 rounded-xl border px-3.5 py-3 text-base leading-relaxed text-slate-900 ${ring} ` +
                (locked ? "" : "cursor-pointer ") +
                (right
                  ? "border-emerald-600 bg-emerald-50"
                  : wrong
                    ? "border-amber-500 bg-amber-50"
                    : chosen
                      ? "border-sky-700 bg-sky-50"
                      : "border-slate-200 " + (locked ? "text-slate-600" : "hover:border-sky-300"))
              }
            >
              <input
                type="radio"
                name={name}
                checked={chosen}
                disabled={locked}
                aria-disabled={held || undefined}
                onChange={() => !held && onChange({ choice: id })}
                className="mt-1.5 size-4 shrink-0 accent-sky-700 focus-visible:!outline-none"
              />
              {/* Read out too, so an answer that is only maths still has a name. */}
              <span className="w-4 shrink-0 font-medium text-slate-500">
                {"ABCDEF"[index]}
              </span>
              <span className="min-w-0 flex-1">
                {picture && <Picture picture={picture} />}
                {chart ? (
                  <>
                    <MotionChart id={`${name.replace(/[^a-zA-Z0-9]/g, "")}${id}`} chart={chart} size="choice" decorative />
                    <Html html={html} className="sr-only" />
                  </>
                ) : (
                  <Html html={html} />
                )}
                {(right || wrong) && (
                  <span
                    className={
                      "mt-1 flex items-center gap-1.5 text-sm font-medium " + (right ? "text-emerald-800" : "text-amber-900")
                    }
                  >
                    {right ? (
                      <PiCheckBold aria-hidden size={15} />
                    ) : (
                      <PiXBold aria-hidden size={15} />
                    )}
                    {right ? (chosen ? "Your answer, and it’s right" : "Right answer") : "Your answer"}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {charts.length > 0 && (
        <>
          <p className="mt-2 text-sm text-slate-600">Every graph has time in seconds along the bottom.</p>
          <ChartValues charts={charts} names={charts.map((_, i) => "ABCDEF"[i])} />
        </>
      )}
    </fieldset>
  );
}

export function NumberAnswer({ question, answer, locked, held, feedback, invalid, onChange, labelledBy, errorId }: Props<"number">) {
  const id = useId();
  const [calculator, setCalculator] = useState(false);
  const text = answer.text ?? "";
  const negative = /^\s*[-−–]/.test(text);
  return (
    <div role="group" aria-labelledby={labelledBy}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div>
          <label htmlFor={id} className="block text-sm font-medium text-slate-700">
            Your answer
          </label>
          <div className="mt-1 flex gap-2">
            {/* The number pad on some phones has no minus sign. */}
            <button
              type="button"
              disabled={locked}
              aria-disabled={held || undefined}
              aria-label="Minus sign"
              aria-pressed={negative}
              onClick={() => onChange({ ...answer, text: negative ? text.replace(/^\s*[-−–]\s*/, "") : `−${text.trimStart()}` })}
              className="grid size-12 shrink-0 place-items-center rounded-xl border border-slate-200 text-lg text-slate-700 hover:border-sky-300 hover:bg-sky-50 disabled:opacity-50 aria-pressed:border-sky-700 aria-pressed:bg-sky-50"
            >
              −
            </button>
            <input
              id={id}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              maxLength={40}
              value={text}
              readOnly={locked || held}
              aria-invalid={invalid?.field === "text"}
              aria-describedby={invalid?.field === "text" ? errorId : undefined}
              onChange={(event) => onChange({ ...answer, text: event.target.value })}
              className={
                "h-12 w-36 rounded-xl border px-3 text-lg tabular-nums text-slate-900 focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-sky-600 " +
                (feedback ? (feedback.correct ? "border-emerald-600 bg-emerald-50" : "border-amber-500 bg-amber-50") : "border-slate-300 bg-white")
              }
            />
          </div>
        </div>
        <fieldset disabled={locked} aria-describedby={invalid?.field === "unit" ? errorId : undefined}>
          <legend className="text-sm font-medium text-slate-700">Unit</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {question.units.map((unit) => (
              <label
                key={unit}
                className={
                  `flex h-12 min-w-12 items-center justify-center rounded-xl border px-3 text-base ${ring} ` +
                  (answer.unit === unit ? "border-sky-700 bg-sky-50 font-medium text-sky-900 " : "border-slate-200 text-slate-700 ") +
                  (locked ? "" : "cursor-pointer hover:border-sky-300")
                }
              >
                <input
                  type="radio"
                  name={`${id}-unit`}
                  checked={answer.unit === unit}
                  aria-disabled={held || undefined}
                  onChange={() => !held && onChange({ ...answer, unit })}
                  className="sr-only"
                  aria-label={UNITS[unit].spoken}
                />
                <span aria-hidden>
                  <Units>{UNITS[unit].label}</Units>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {!locked && (
        <>
          <button
            type="button"
            aria-expanded={calculator}
            onClick={() => setCalculator(!calculator)}
            className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-sky-700 hover:underline"
          >
            <PiCalculator aria-hidden size={17} />
            {calculator ? "Close calculator" : "Calculator"}
          </button>
          {calculator && (
            <div className="mt-1 w-fit max-w-full rounded-2xl border border-slate-200 p-3">
              <Calculator onUse={(value) => onChange({ ...answer, text: value })} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
