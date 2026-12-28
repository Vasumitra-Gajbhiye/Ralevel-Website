"use client";

import { PiArrowsClockwiseBold, PiCaretLeftBold, PiCaretRightBold } from "react-icons/pi";
import { type ReactNode, useState } from "react";

type PreviewCard = { front: ReactNode; back: ReactNode };

export default function DeckPreview({
  subject,
  slides,
}: {
  subject: string;
  slides: PreviewCard[];
}) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState(false);
  const card = slides[index];
  function move(step: number) {
    setAnswer(false);
    setIndex((i) => (i + step + slides.length) % slides.length);
  }
  if (!card) return null;
  return (
    <div className="relative isolate mx-auto w-full min-w-0 max-w-[425px] pt-4">
      <div
        aria-hidden
        className="absolute inset-x-7 inset-y-0 -z-10 rounded-[22px] bg-cyan-400/70"
      />
      <div
        aria-hidden
        className="absolute inset-x-3.5 inset-y-2 -z-10 rounded-[22px] bg-cyan-100 ring-1 ring-cyan-500/20"
      />
      <div className="relative grid min-h-[230px] grid-rows-[auto_1fr_auto] rounded-[22px] border border-white bg-white px-4 pb-3 pt-5 text-slate-900 shadow-[0_14px_36px_-12px_rgba(2,80,148,0.24)] sm:px-6">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span className="truncate text-sky-700">
            {subject} · {answer ? "Answer" : "Question"}
          </span>
          <span className="shrink-0 tabular-nums">
            {index + 1} / {slides.length}
          </span>
        </div>
        <div
          aria-live="polite"
          className="my-3 grid max-h-52 min-w-0 items-center overflow-auto text-center text-lg font-medium sm:text-xl"
        >
          <div
            key={index + String(answer)}
            className="min-w-0 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
          >
            {answer ? card.back : card.front}
          </div>
        </div>
        <div className="flex items-center justify-between gap-1 border-t border-slate-100 pt-2">
          <button
            aria-label="Previous preview card"
            className="grid size-11 place-items-center rounded-full text-slate-600 hover:bg-sky-50 disabled:invisible"
            disabled={slides.length < 2}
            onClick={() => move(-1)}
          >
            <PiCaretLeftBold aria-hidden size={19} />
          </button>
          <button
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-sky-700 hover:bg-sky-50"
            onClick={() => setAnswer(!answer)}
          >
            <PiArrowsClockwiseBold
              size={16}
              className={
                answer
                  ? "rotate-180 transition-transform"
                  : "transition-transform"
              }
              aria-hidden
            />
            {answer ? "Question" : "Flip card"}
          </button>
          <button
            aria-label="Next preview card"
            className="grid size-11 place-items-center rounded-full text-slate-600 hover:bg-sky-50 disabled:invisible"
            disabled={slides.length < 2}
            onClick={() => move(1)}
          >
            <PiCaretRightBold aria-hidden size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}
