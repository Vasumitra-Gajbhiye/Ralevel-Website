"use client";

import type { FigureRef } from "@/lib/course/content/figure";
import { stepThroughPredictionAnswer, type StepThroughSettings } from "@/lib/course/lessons/blocks/interactive/step-through-figure";
import type { WidgetPrediction } from "@/lib/course/lessons/blocks/interactive/shared";
import { PiCaretLeftBold, PiCaretRightBold, PiImage } from "react-icons/pi";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import {
  quietButton,
  UnitText,
  useDebouncedAnnouncement,
  WidgetPredictGate,
  WidgetShell,
  WidgetValuesTable,
} from "./shared";

/**
 * Small loader/renderer interface so the figures track can plug in real stored
 * SVG rendering later without changing this widget.
 */
export type FigureStageRenderer = (ref: FigureRef, stageTitle: string) => ReactNode;

type StepThroughBlockProps = {
  block: {
    id?: string;
    kind: "interactive";
    widget: "step-through-figure";
    settings: StepThroughSettings;
    caption: string;
    predict?: WidgetPrediction;
  };
  renderFigure?: FigureStageRenderer;
};

function DefaultFigurePlaceholder({ figure, title }: { figure: FigureRef; title: string }) {
  return (
    <div
      role="img"
      aria-label={`Figure placeholder for ${title} (${figure.id}, revision ${figure.revision})`}
      className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#6b93a8] bg-[#e6f6fa]/60 p-4 text-center text-slate-700 dark:border-[#7aa5b8] dark:bg-[#103044] dark:text-[#cceaf2]"
    >
      <PiImage aria-hidden size={28} className="text-[#0891b2] dark:text-[#5fdcf2]" />
      <p className="text-sm font-medium text-slate-900 dark:text-[#e6f7fb]">{title}</p>
      <p className="font-mono text-xs text-slate-600 dark:text-[#9cc2d3]">
        Figure: {figure.id} (rev {figure.revision})
      </p>
    </div>
  );
}

export default function StepThroughFigure({ block, renderFigure }: StepThroughBlockProps) {
  const { settings, caption, predict } = block;
  const total = settings.stages.length;
  const [index, setIndex] = useState(0);
  const [chosenIndex, setChosenIndex] = useState<number | null | undefined>(predict ? undefined : null);
  const [moved, setMoved] = useState(false);

  const unlocked = !predict || chosenIndex !== undefined;
  const stage = settings.stages[Math.min(Math.max(index, 0), total - 1)];
  const predictedCount = stepThroughPredictionAnswer(settings);

  const announcement = useDebouncedAnnouncement(
    `Stage ${index + 1} of ${total}: ${stage.title}. ${stage.explanation}`,
    moved,
    180,
  );

  function goTo(next: number) {
    const clamped = Math.min(total - 1, Math.max(0, next));
    setMoved(true);
    setIndex(clamped);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!unlocked) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(index - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      goTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      goTo(total - 1);
    }
  }

  return (
    <WidgetShell
      label={settings.title ? `Step-through figure: ${settings.title}` : "Step-through figure"}
      title={settings.title}
      caption={caption}
      announcement={announcement}
    >
      {predict && (
        <WidgetPredictGate
          predict={predict}
          computedAnswer={predictedCount}
          unit="stages"
          sigFigs={2}
          revealed={unlocked}
          chosenIndex={chosenIndex}
          onUnlock={(idx) => setChosenIndex(idx)}
        />
      )}

      <div
        tabIndex={unlocked ? 0 : -1}
        onKeyDown={handleKeyDown}
        aria-roledescription="step-through sequence"
        className="space-y-4 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 dark:focus-visible:ring-[#5fdcf2] dark:focus-visible:ring-offset-[#0a2233]"
      >
        {/* Figure stage slot */}
        <div className="min-w-0">
          {renderFigure ? (
            renderFigure(stage.figure, stage.title)
          ) : (
            <DefaultFigurePlaceholder figure={stage.figure} title={stage.title} />
          )}
        </div>

        {/* Stage explanation */}
        <div className="min-h-[5.5rem] rounded-xl bg-slate-50 px-4 py-3 dark:bg-[#103044]">
          <p className="text-xs font-medium uppercase tracking-wide text-[#0e7490] dark:text-[#5fdcf2]">
            Stage {index + 1} of {total}
          </p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-[#e6f7fb]">
            <UnitText>{stage.title}</UnitText>
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-[#cceaf2]">
            <UnitText>{stage.explanation}</UnitText>
          </p>
        </div>

        {/* Navigation controls */}
        {unlocked && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              className={quietButton}
              disabled={index <= 0}
              onClick={() => goTo(index - 1)}
            >
              <PiCaretLeftBold size={16} aria-hidden />
              Back
            </button>

            <div className="flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="Choose stage">
              {settings.stages.map((s, i) => (
                <button
                  key={s.id ?? `${s.figure.id}-${i}`}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === index ? "step" : undefined}
                  aria-label={`Stage ${i + 1}: ${s.title}`}
                  className={
                    "grid size-9 place-items-center rounded-full text-xs font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 motion-safe:transition-colors " +
                    (i === index
                      ? "bg-[#0891b2] text-white dark:bg-[#06a5c4] dark:text-[#0a2233]"
                      : "bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-sky-800 dark:bg-[#143a4e] dark:text-[#9cc2d3] dark:hover:text-[#e6f7fb]")
                  }
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={quietButton}
              disabled={index >= total - 1}
              onClick={() => goTo(index + 1)}
            >
              Next
              <PiCaretRightBold size={16} aria-hidden />
            </button>
          </div>
        )}
      </div>

      <WidgetValuesTable
        summary="Show all stages"
        caption="All stages in order"
        headers={["Stage", "Title", "Explanation"]}
        rows={settings.stages.map((s, i) => [String(i + 1), s.title, s.explanation])}
      />
    </WidgetShell>
  );
}
