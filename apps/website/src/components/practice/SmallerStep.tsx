"use client";

import type { PracticeSession, SessionItem } from "@/lib/course/practice/session";
import type { Feedback } from "@/lib/course/practice/types";
import { PiCaretDownBold, PiCheckBold, PiXBold } from "react-icons/pi";
import { useState } from "react";
import Html from "./Html";

const SECOND_MISS = 2;

/** After a second miss on one idea in this set, when a smaller step on it is ready. */
export function offersSmaller(session: PracticeSession, item: SessionItem, feedback: Pick<Feedback, "correct" | "smaller">) {
  if (feedback.correct || !feedback.smaller) return false;
  return session.items.filter((i) => i.skill === item.skill && !i.withdrawn && i.attempt && !i.attempt.correct).length >= SECOND_MISS;
}

/**
 * One easier decision, for someone who has missed the same idea twice. Closed
 * until asked for. The choice is kept only here: nothing is sent, saved or
 * counted, and the buttons to go on stay where they were.
 */
export default function SmallerStep({ step }: { step: NonNullable<Feedback["smaller"]> }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const picked = chosen === null ? null : step.choices[chosen];
  return (
    <details className="group/smaller mb-4 rounded-2xl border border-slate-200 px-4 sm:px-5">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
        Try a smaller step first
        <PiCaretDownBold aria-hidden size={17} className="group-open/smaller:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="pb-4 text-base leading-relaxed text-slate-700">
        <p className="text-sm text-slate-600">Optional. This isn’t marked or saved, and you can go on at any time.</p>
        <Html html={step.prompt} className="mt-2 text-slate-900" />
        <div className="mt-3 flex flex-col gap-2">
          {step.choices.map((choice, index) => (
            <button
              key={choice.html}
              type="button"
              aria-pressed={chosen === index}
              onClick={() => setChosen(index)}
              className="min-h-12 rounded-xl border border-slate-300 px-4 py-2 text-left text-slate-900 hover:border-sky-600 aria-pressed:border-sky-700 aria-pressed:bg-sky-50"
            >
              <Html html={choice.html} />
            </button>
          ))}
        </div>
        <div role="status" className="mt-3">
          {picked && (
            <div className="flex gap-2.5">
              {picked.right ? (
                <PiCheckBold aria-hidden size={18} className="mt-1 shrink-0 text-emerald-700" />
              ) : (
                <PiXBold aria-hidden size={18} className="mt-1 shrink-0 text-amber-700" />
              )}
              <Html html={picked.reply} className="min-w-0" />
            </div>
          )}
        </div>
      </div>
    </details>
  );
}
