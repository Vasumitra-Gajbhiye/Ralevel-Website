"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { formatSigFigs, formatValue, formatWithUnit } from "@/lib/course/calc";
import {
  evaluateFormula,
  formulaInitialValues,
  formulaPredictionAnswer,
  formulaSubstitutionLine,
  formulaTableRows,
  type FormulaSettings,
} from "@/lib/course/lessons/blocks/interactive/formula-explorer";
import { displayUnit, type WidgetPrediction } from "@/lib/course/lessons/blocks/interactive/shared";
import { useMemo, useState } from "react";
import {
  quietButton,
  UnitText,
  useDebouncedAnnouncement,
  WidgetControl,
  WidgetPredictGate,
  WidgetShell,
  WidgetValuesTable,
} from "./shared";

type FormulaBlockProps = {
  block: {
    id?: string;
    kind: "interactive";
    widget: "formula-explorer";
    settings: FormulaSettings;
    caption: string;
    predict?: WidgetPrediction;
  };
};

export default function FormulaExplorer({ block }: FormulaBlockProps) {
  const { settings, caption, predict } = block;
  const initial = useMemo(() => formulaInitialValues(settings), [settings]);
  const [values, setValues] = useState<Record<string, number>>(initial);
  const [held, setHeld] = useState<Set<string>>(() => new Set());
  const [chosenIndex, setChosenIndex] = useState<number | null | undefined>(predict ? undefined : null);
  const [moved, setMoved] = useState(false);

  const unlocked = !predict || chosenIndex !== undefined;
  const sigFigs = settings.result.sigFigs ?? 3;
  const resultUnit = displayUnit(settings.result.unit);

  const outcome = useMemo(() => evaluateFormula(settings, values), [settings, values]);
  const working = useMemo(() => formulaSubstitutionLine(settings, values), [settings, values]);
  const computedPrediction = useMemo(() => formulaPredictionAnswer(settings), [settings]);

  const formulaHtml = useMemo(() => {
    try {
      return katex.renderToString(settings.tex, { throwOnError: true, displayMode: true, strict: "error" });
    } catch {
      return null;
    }
  }, [settings.tex]);

  const liveMessage = outcome.ok
    ? `${settings.result.name} is ${formatSigFigs(outcome.value, sigFigs)}${resultUnit ? ` ${resultUnit}` : ""}.`
    : `${settings.result.name} is undefined for these values.`;
  const announcement = useDebouncedAnnouncement(liveMessage, moved);

  const holdableSet = useMemo(() => new Set(settings.holdable ?? []), [settings.holdable]);
  const varyCandidate =
    settings.quantities.find((q) => !held.has(q.id))?.id ?? settings.quantities[0]?.id ?? "";
  const [tableVar, setTableVar] = useState(varyCandidate);
  const activeTableVar = settings.quantities.some((q) => q.id === tableVar) ? tableVar : varyCandidate;
  const tableQty = settings.quantities.find((q) => q.id === activeTableVar);
  const tableRows = useMemo(
    () =>
      activeTableVar
        ? formulaTableRows(settings, values, activeTableVar, 5).map((r) => [
            formatWithUnit(r.input, displayUnit(tableQty?.unit ?? ""), { maxDecimals: 3 }),
            r.output !== null ? formatWithUnit(r.output, resultUnit, { sigFigs }) : "—",
          ])
        : [],
    [settings, values, activeTableVar, tableQty?.unit, resultUnit, sigFigs],
  );

  function updateValue(id: string, next: number) {
    setMoved(true);
    setValues((prev) => ({ ...prev, [id]: next }));
  }

  function applyPreset(presetValues: Readonly<Record<string, number>>) {
    setMoved(true);
    setValues((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(presetValues)) {
        if (!held.has(k)) next[k] = v;
      }
      return next;
    });
  }

  function toggleHold(id: string) {
    setHeld((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <WidgetShell
      label={settings.title ? `Explore formula: ${settings.title}` : "Formula explorer"}
      title={settings.title}
      caption={caption}
      announcement={unlocked ? announcement : ""}
    >
      {/* Display equation and condition */}
      <div className="rounded-xl bg-slate-50 px-4 py-3 dark:bg-[#103044]">
        {formulaHtml ? (
          <div
            className="overflow-x-auto overflow-y-hidden py-1 text-slate-900 dark:text-[#e6f7fb] [&_.katex-display]:my-1"
            dangerouslySetInnerHTML={{ __html: formulaHtml }}
          />
        ) : (
          <p className="text-center font-mono text-base font-semibold">{settings.expression}</p>
        )}
        <p className="mt-2 text-center text-xs leading-relaxed text-slate-600 dark:text-[#9cc2d3]">
          <span className="font-medium text-slate-700 dark:text-[#cceaf2]">Condition: </span>
          <UnitText>{settings.condition}</UnitText>
        </p>
      </div>

      {/* Optional predict-first gate */}
      {predict && (
        <WidgetPredictGate
          predict={predict}
          computedAnswer={computedPrediction}
          unit={resultUnit}
          sigFigs={sigFigs}
          revealed={unlocked}
          chosenIndex={chosenIndex}
          onUnlock={(idx) => setChosenIndex(idx)}
        />
      )}

      {/* Live result + substituted working line. Hidden until the guess is in: it is the answer. */}
      {unlocked && (
        <div className="rounded-xl border border-[#0891b2]/25 bg-[#a5e8f4]/20 px-4 py-3 dark:border-[#06a5c4]/40 dark:bg-[#0d5f75]/25">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="text-sm font-medium text-slate-700 dark:text-[#cceaf2]">
              {settings.result.name} ({settings.result.symbol})
            </span>
            <span className="text-2xl font-semibold tabular-nums text-[#0e7490] dark:text-[#5fdcf2]">
              {outcome.ok ? (
                <UnitText>{formatWithUnit(outcome.value, resultUnit, { sigFigs })}</UnitText>
              ) : (
                "—"
              )}
            </span>
          </div>
          <p className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-slate-700 tabular-nums dark:text-[#cceaf2] sm:text-sm">
            <UnitText>{working}</UnitText>
          </p>
        </div>
      )}

      {/* Controls */}
      {unlocked && (
        <div className="space-y-4">
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {settings.quantities.map((q) => (
              <WidgetControl
                key={q.id}
                label={q.name}
                symbol={q.symbol}
                value={values[q.id] ?? q.start}
                min={q.min}
                max={q.max}
                step={q.step}
                unit={q.unit}
                held={held.has(q.id)}
                onToggleHold={holdableSet.has(q.id) ? () => toggleHold(q.id) : undefined}
                onChange={(next) => updateValue(q.id, next)}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {settings.presets?.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={quietButton}
                onClick={() => applyPreset(preset.values)}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setMoved(true);
                setValues(initial);
                setHeld(new Set());
              }}
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Values table */}
      <div className="space-y-2">
        {settings.quantities.length > 1 && unlocked && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-[#9cc2d3]">
            <span>Table varies:</span>
            {settings.quantities.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setTableVar(q.id)}
                aria-pressed={activeTableVar === q.id}
                className={
                  "min-h-8 rounded-lg border px-2.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 " +
                  (activeTableVar === q.id
                    ? "border-sky-600 bg-sky-50 text-sky-800 dark:border-[#5fdcf2] dark:bg-[#0d5f75]/60 dark:text-[#e6f7fb]"
                    : "border-slate-200 text-slate-600 hover:border-sky-300 dark:border-slate-700 dark:text-[#9cc2d3]")
                }
              >
                {q.symbol}
              </button>
            ))}
          </div>
        )}
        {unlocked && (
          <WidgetValuesTable
            caption={`${settings.result.name} as ${tableQty?.name ?? "input"} varies with other quantities fixed`}
            headers={[
              `${tableQty?.symbol ?? "Input"} / ${displayUnit(tableQty?.unit ?? "") || "1"}`,
              `${settings.result.symbol} / ${resultUnit || "1"}`,
            ]}
            rows={tableRows.map((row) => row)}
          />
        )}
        <p className="sr-only">
          Current inputs:{" "}
          {settings.quantities.map((q) => `${q.name} ${formatValue(values[q.id] ?? q.start)} ${q.unit}`).join(", ")}.
        </p>
      </div>
    </WidgetShell>
  );
}
