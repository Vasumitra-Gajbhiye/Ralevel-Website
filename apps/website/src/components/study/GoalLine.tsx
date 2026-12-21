"use client";

import { DAILY_GOALS, type DailyGoal } from "@/lib/study/goals";
import { useState } from "react";

const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

/** "6 of 20 today" with a thin bar, and a way to change the goal. */
export default function GoalLine({ goal: saved, doneToday }: { goal: number; doneToday: number }) {
  const [goal, setGoal] = useState(saved);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const choose = async (next: DailyGoal) => {
    if (saving) return;
    if (next === goal) return setOpen(false);
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/study/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: next, timeZone: browserTimeZone() }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setGoal(next);
      setOpen(false);
    } catch {
      setError("Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const done = doneToday >= goal;
  return (
    <div className="text-sm text-slate-600">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p>{done ? `Goal done · ${goal} cards` : `${doneToday} of ${goal} today`}</p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="text-slate-500 hover:text-slate-900 hover:underline"
        >
          Change goal
        </button>
      </div>
      {!done && (
        <div
          role="progressbar"
          aria-label="Today's goal"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={doneToday}
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-sky-700"
            style={{ width: `${(doneToday / goal) * 100}%` }}
          />
        </div>
      )}
      {open && (
        <div className="mt-3">
          <div
            role="radiogroup"
            aria-label="Cards a day"
            className="inline-flex overflow-hidden rounded-full border border-slate-200"
          >
            {DAILY_GOALS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={option === goal}
                disabled={saving}
                onClick={() => choose(option)}
                className={`px-3 py-2.5 text-sm transition disabled:opacity-60 ${
                  option === goal
                    ? "bg-sky-700 font-medium text-white"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Cards a day</p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
