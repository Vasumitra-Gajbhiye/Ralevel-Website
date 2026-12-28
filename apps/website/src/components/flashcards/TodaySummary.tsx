"use client";

import { plural } from "@/lib/flashcards/browse";
import { dueWording } from "@/lib/study/days";
import type { TodayResponse } from "@/lib/study/types";
import { PiFlameFill } from "react-icons/pi";

const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
};

/** The streak, today's goal and what comes next, under "N cards done". */
export default function TodaySummary({ today }: { today: TodayResponse }) {
  const goalDone = today.doneToday >= today.goal;
  return (
    <div className="space-y-3 text-sm text-slate-600" aria-live="polite">
      {today.streak > 0 && (
        <p className="flex items-center justify-center gap-1.5 font-medium text-slate-900">
          <PiFlameFill aria-hidden className="h-4 w-4 text-orange-500" />
          {today.streak === 1 ? "Streak started" : `${today.streak}-day study streak`}
        </p>
      )}
      {goalDone ? (
        <p>Goal done</p>
      ) : (
        <div className="mx-auto max-w-48">
          <p>
            {today.doneToday} of {today.goal} today
          </p>
          <div
            role="progressbar"
            aria-label="Today's goal"
            aria-valuemin={0}
            aria-valuemax={today.goal}
            aria-valuenow={today.doneToday}
            className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className="h-full rounded-full bg-sky-700"
              style={{ width: `${(today.doneToday / today.goal) * 100}%` }}
            />
          </div>
        </div>
      )}
      {today.dueNow > 0 ? (
        <p>
          {plural(today.dueNow, "more card")} due now ·{" "}
          {/* A full load, so the review page starts a new sitting. */}
          <a href="/flashcards/review" className="font-medium text-sky-700 hover:underline">
            Review
          </a>
        </p>
      ) : (
        today.nextDue && (
          <p>Next cards due {dueWording(new Date(today.nextDue), new Date(), browserTimeZone())}</p>
        )
      )}
    </div>
  );
}
