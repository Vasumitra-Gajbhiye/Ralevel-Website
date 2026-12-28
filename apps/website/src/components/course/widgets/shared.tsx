"use client";

import { formatSigFigs, formatValue, formatWithUnit, spokenUnit } from "@/lib/course/calc";
import { findMatchingChoiceIndex, valuesMatch, type ColorRole, type WidgetPrediction } from "@/lib/course/lessons/blocks/interactive/shared";
import { PiCaretDownBold, PiLockFill, PiLockOpen, PiMinusBold, PiPlusBold } from "react-icons/pi";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

// Shared Tailwind tokens matching MotionGraphExplorer and tools/figures/guide/desk-ink.md.
export const quietButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 motion-safe:transition-colors dark:border-slate-700 dark:bg-[#123347] dark:text-[#e6f7fb] dark:hover:border-[#06a5c4] dark:hover:bg-[#143a4e] dark:focus-visible:ring-[#5fdcf2] dark:focus-visible:ring-offset-[#0a2233]";

export const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 motion-safe:transition-colors dark:bg-[#06a5c4] dark:text-[#0a2233] dark:hover:bg-[#5fdcf2] dark:focus-visible:ring-[#5fdcf2] dark:focus-visible:ring-offset-[#0a2233]";

export const textLink =
  "inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-sky-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:text-[#5fdcf2] dark:focus-visible:ring-[#5fdcf2]";

/** Desk ink colour role styles (light + dark) shared between SVG curves, arrows, and legends. */
export const ROLE_STYLE: Readonly<
  Record<
    ColorRole,
    {
      stroke: string;
      fill: string;
      tintFill: string;
      text: string;
      chip: string;
      swatch: string;
    }
  >
> = {
  cyan: {
    stroke: "stroke-[#0891b2] dark:stroke-[#06a5c4]",
    fill: "fill-[#0891b2] dark:fill-[#06a5c4]",
    tintFill: "fill-[#a5e8f4]/60 dark:fill-[#0d5f75]/55",
    text: "text-[#0e7490] dark:text-[#5fdcf2]",
    chip: "bg-[#a5e8f4]/40 text-[#0e7490] dark:bg-[#0d5f75]/60 dark:text-[#5fdcf2]",
    swatch: "bg-[#0891b2] dark:bg-[#06a5c4]",
  },
  indigo: {
    stroke: "stroke-[#4f46e5] dark:stroke-[#7f7bf5]",
    fill: "fill-[#4f46e5] dark:fill-[#7f7bf5]",
    tintFill: "fill-[#d3d4ff]/60 dark:fill-[#3b3a94]/50",
    text: "text-[#4338ca] dark:text-[#b0aeff]",
    chip: "bg-[#d3d4ff]/50 text-[#4338ca] dark:bg-[#3b3a94]/60 dark:text-[#b0aeff]",
    swatch: "bg-[#4f46e5] dark:bg-[#7f7bf5]",
  },
  coral: {
    stroke: "stroke-[#e2571e] dark:stroke-[#ee7340]",
    fill: "fill-[#e2571e] dark:fill-[#ee7340]",
    tintFill: "fill-[#ffd0b8]/55 dark:fill-[#87421f]/50",
    text: "text-[#b9430f] dark:text-[#ffab86]",
    chip: "bg-[#ffd0b8]/50 text-[#b9430f] dark:bg-[#87421f]/60 dark:text-[#ffab86]",
    swatch: "bg-[#e2571e] dark:bg-[#ee7340]",
  },
};

export function ROLE_HEX(role: ColorRole): { stroke: string; fill: string } {
  if (role === "indigo") return { stroke: "#4f46e5", fill: "#4f46e5" };
  if (role === "coral") return { stroke: "#e2571e", fill: "#e2571e" };
  return { stroke: "#0891b2", fill: "#0891b2" };
}

/** Format unit strings cleanly with readable superscripts inside HTML text. */
const SUP_MAP: Readonly<Record<string, string>> = {
  "⁻³": "−3",
  "⁻²": "−2",
  "⁻¹": "−1",
  "⁻⁴": "−4",
  "²": "2",
  "³": "3",
};

export function UnitText({ children }: { children: string }) {
  const joined = children.replace(/m s⁻/g, "m\u00a0s⁻");
  const parts = joined.split(/(⁻[¹²³⁴]|[²³])/g);
  return (
    <>
      {parts.map((part, i) =>
        Object.hasOwn(SUP_MAP, part) ? (
          <sup key={i} className="text-[0.72em] leading-none">
            {SUP_MAP[part]}
          </sup>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Outer card frame shared by every interactive widget. */
export function WidgetShell({
  label,
  title,
  caption,
  announcement,
  children,
}: {
  label: string;
  title?: string;
  caption: string;
  announcement: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="my-8 min-w-0 max-w-full overflow-x-clip rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 dark:border-slate-700 dark:bg-[#0a2233] dark:text-[#e6f7fb] sm:p-6"
    >
      {title && <h3 className="mb-3 text-lg font-semibold tracking-tight text-slate-900 dark:text-[#e6f7fb]">{title}</h3>}
      <div className="min-w-0 space-y-5">{children}</div>
      <p className="mt-4 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-[#9cc2d3]">
        <UnitText>{caption}</UnitText>
      </p>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}

/** Keyboard- and touch-friendly labelled slider with +/− buttons (44px targets). */
export function WidgetControl({
  label,
  symbol,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  held,
  onToggleHold,
  disabled = false,
}: {
  label: string;
  symbol?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
  held?: boolean;
  onToggleHold?: () => void;
  disabled?: boolean;
}) {
  const id = useId();
  const isLocked = disabled || Boolean(held);
  const displayU = unit.trim().toLowerCase() === "dimensionless" ? "" : unit.trim();
  const stepRound = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    return Number(clamped.toPrecision(10));
  };
  const formatted = formatWithUnit(value, displayU, { maxDecimals: 3 });

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 text-sm">
        <div className="flex min-w-0 items-center gap-2">
          <label htmlFor={id} className="truncate font-medium text-slate-700 dark:text-[#cceaf2]">
            {label}
            {symbol && symbol !== label ? (
              <span className="ml-1 text-slate-500 dark:text-[#7aa5b8]">({symbol})</span>
            ) : null}
          </label>
          {onToggleHold && (
            <button
              type="button"
              onClick={onToggleHold}
              aria-pressed={Boolean(held)}
              aria-label={held ? `Unlock ${label}` : `Hold ${label} fixed`}
              className={
                "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 motion-safe:transition-colors " +
                (held
                  ? "border-sky-600 bg-sky-50 text-sky-800 dark:border-[#5fdcf2] dark:bg-[#0d5f75]/60 dark:text-[#e6f7fb]"
                  : "border-slate-200 text-slate-600 hover:border-sky-300 dark:border-slate-700 dark:text-[#9cc2d3]")
              }
            >
              {held ? <PiLockFill size={12} aria-hidden /> : <PiLockOpen size={12} aria-hidden />}
              {held ? "Fixed" : "Fix"}
            </button>
          )}
        </div>
        <span aria-hidden className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
          <UnitText>{formatted}</UnitText>
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:border-sky-300 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-[#e6f7fb] dark:hover:border-[#06a5c4] dark:hover:bg-[#143a4e]"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={isLocked || value <= min + 1e-12}
          onClick={() => onChange(stepRound(value - step))}
        >
          <PiMinusBold size={16} aria-hidden />
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={isLocked}
          aria-valuetext={`${formatValue(value, { maxDecimals: 3 })} ${spokenUnit(displayU)}`.trim()}
          onChange={(e) => onChange(stepRound(Number(e.target.value)))}
          className="h-11 w-full min-w-0 cursor-pointer accent-sky-700 disabled:cursor-not-allowed disabled:opacity-50 dark:accent-[#06a5c4]"
        />
        <button
          type="button"
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:border-sky-300 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-[#e6f7fb] dark:hover:border-[#06a5c4] dark:hover:bg-[#143a4e]"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={isLocked || value >= max - 1e-12}
          onClick={() => onChange(stepRound(value + step))}
        >
          <PiPlusBold size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** Optional predict-first gate shared by every widget. Answer is always computed from settings. */
export function WidgetPredictGate({
  predict,
  computedAnswer,
  unit = "",
  sigFigs = 3,
  onUnlock,
  revealed,
  chosenIndex,
}: {
  predict: WidgetPrediction;
  computedAnswer: number | null;
  unit?: string;
  sigFigs?: number;
  onUnlock: (choiceIndex: number | null) => void;
  revealed: boolean;
  chosenIndex: number | null | undefined;
}) {
  const name = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (revealed) feedbackRef.current?.focus({ preventScroll: true });
  }, [revealed]);

  const rightIndex =
    computedAnswer !== null ? findMatchingChoiceIndex(predict.choices, computedAnswer, sigFigs) : -1;
  const formattedAnswer =
    computedAnswer !== null ? formatWithUnit(computedAnswer, unit, { sigFigs }) : "—";

  if (revealed) {
    const picked = chosenIndex !== null && chosenIndex !== undefined ? predict.choices[chosenIndex] : null;
    const isRight =
      picked !== null &&
      computedAnswer !== null &&
      typeof picked.value === "number" &&
      valuesMatch(picked.value, computedAnswer, sigFigs);

    return (
      <div
        ref={feedbackRef}
        tabIndex={-1}
        className="min-h-[4.5rem] rounded-xl bg-sky-50 p-4 text-sm leading-relaxed text-slate-700 focus:!outline-none dark:bg-[#103044] dark:text-[#cceaf2]"
      >
        {picked ? (
          <p>
            <strong className="font-semibold text-slate-900 dark:text-[#e6f7fb]">
              {isRight
                ? `Yes, ${formatSigFigs(computedAnswer!, sigFigs)}${unit ? ` ${unit}` : ""}.`
                : `Not quite. It’s ${formattedAnswer}${
                    typeof picked.value === "number"
                      ? `, not ${formatWithUnit(picked.value, unit, { maxDecimals: 3 })}.`
                      : "."
                  }`}
            </strong>{" "}
            <UnitText>{picked.reply}</UnitText>
          </p>
        ) : (
          <p>
            <strong className="font-semibold text-slate-900 dark:text-[#e6f7fb]">
              Controls unlocked.
            </strong>{" "}
            {rightIndex !== -1 && (
              <>
                Starting value: <UnitText>{formattedAnswer}</UnitText>.
              </>
            )}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      noValidate
      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-[#103044]/70"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected !== null) {
          onUnlock(selected);
        } else {
          setMissing(true);
          firstRef.current?.focus();
        }
      }}
    >
      <fieldset>
        <legend className="font-semibold leading-snug text-slate-900 dark:text-[#e6f7fb]">
          Predict first. <UnitText>{predict.prompt}</UnitText>
        </legend>
        <div className="mt-3 grid grid-cols-1 gap-2 xs:grid-cols-2">
          {predict.choices.map((choice, index) => (
            <label
              key={`${choice.value}-${index}`}
              className={
                "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm font-medium tabular-nums text-slate-900 focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2 motion-safe:transition-colors dark:text-[#e6f7fb] dark:focus-within:ring-[#5fdcf2] dark:focus-within:ring-offset-[#0a2233] " +
                (selected === index
                  ? "border-sky-700 bg-sky-50 dark:border-[#5fdcf2] dark:bg-[#0d5f75]/60"
                  : "border-slate-200 bg-white hover:border-sky-300 dark:border-slate-700 dark:bg-[#123347] dark:hover:border-[#06a5c4]")
              }
            >
              <input
                ref={index === 0 ? firstRef : undefined}
                type="radio"
                name={name}
                checked={selected === index}
                onChange={() => {
                  setSelected(index);
                  setMissing(false);
                }}
                className="size-4 accent-sky-700 focus-visible:!outline-none dark:accent-[#06a5c4]"
              />
              <span>
                <UnitText>
                  {typeof choice.value === "number"
                    ? formatWithUnit(choice.value, unit, { maxDecimals: 3 })
                    : choice.value}
                </UnitText>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {missing && (
        <p role="alert" className="mt-2 text-sm text-amber-800 dark:text-amber-300">
          Choose a prediction first, or explore without guessing.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
        <button type="submit" className={primaryButton}>
          Check prediction
        </button>
        <button type="button" className={textLink} onClick={() => onUnlock(null)}>
          Explore without guessing
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-600 dark:text-[#9cc2d3]">This prediction isn’t marked or saved.</p>
    </form>
  );
}

/** Accessible collapsible values table matching MotionReadings. */
export function WidgetValuesTable({
  summary = "Show the values",
  caption,
  headers,
  rows,
}: {
  summary?: string;
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <details className="group/table min-w-0">
      <summary className={`${textLink} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {summary}
        <PiCaretDownBold aria-hidden size={16} className="group-open/table:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[240px] text-sm tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-slate-600 dark:text-[#9cc2d3]">
            <tr>
              {headers.map((h, i) => (
                <th
                  key={`${h}-${i}`}
                  scope="col"
                  className={`py-1.5 font-medium ${i === 0 ? "pr-3 text-left" : "pl-3 text-right"}`}
                >
                  <UnitText>{h}</UnitText>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, r) => (
              <tr key={r} className="border-t border-slate-100 dark:border-slate-800">
                {cells.map((cell, c) =>
                  c === 0 ? (
                    <th key={c} scope="row" className="py-1.5 pr-3 text-left font-normal text-slate-800 dark:text-[#e6f7fb]">
                      <UnitText>{cell}</UnitText>
                    </th>
                  ) : (
                    <td key={c} className="py-1.5 pl-3 text-right text-slate-900 dark:text-[#e6f7fb]">
                      <UnitText>{cell}</UnitText>
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Debounce polite screen-reader announcements so rapid slider drags stay quiet. */
export function useDebouncedAnnouncement(message: string, active: boolean, delayMs = 650): string {
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSpoken(message), delayMs);
    return () => clearTimeout(timer);
  }, [message, active, delayMs]);
  return spoken;
}
