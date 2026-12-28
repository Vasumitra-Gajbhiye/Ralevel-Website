"use client";

import { useEffect, useState } from "react";
import { PiCheckBold, PiTarget } from "react-icons/pi";
import { localDay, studyWeek } from "@/lib/study-dashboard";
import { readWeek, saveWeek, type WeekLog } from "@/lib/study-days";

export default function WeeklyGoal({ account, practice }: { account?: string; /** Whether practice answers count too. */ practice?: boolean }) {
  const [now, setNow] = useState<Date>();
  const [log, setLog] = useState<WeekLog>({ goal: 3, days: [] });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    function refresh() {
      const date = new Date();
      setNow(date);
      try {
        setLog(readWeek(date, account));
      } catch {
        setFailed(true);
      }
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
      clearInterval(timer);
    };
  }, [account]);
  function update(next: WeekLog) {
    setLog(next);
    try {
      saveWeek(next, account);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  const week = now ? studyWeek(now) : [];
  const today = now ? localDay(now) : "";
  const count = log.days.length;
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold tracking-tight">
          <PiTarget aria-hidden size={19} className="text-sky-700" />
          Weekly goal
        </h2>
        <select
          aria-label="Study days per week"
          className="min-h-10 rounded-lg bg-sky-50 px-2 text-sm font-medium text-sky-800"
          value={log.goal}
          onChange={(e) => update({ ...log, goal: Number(e.target.value) })}
        >
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "day" : "days"}
            </option>
          ))}
        </select>
      </div>
      <p aria-live="polite" className="mb-3 mt-4 text-sm text-slate-600">
        {count >= log.goal ? "Goal reached · " : ""}
        <strong className="font-semibold text-slate-900">
          {count} of {log.goal}
        </strong>{" "}
        study days this week
      </p>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => {
          const day = week[i];
          const active = log.days.includes(day);
          return (
            <button
              key={label}
              disabled={!day || i > week.indexOf(today)}
              aria-pressed={active}
              aria-label={label + " studied"}
              aria-current={day === today ? "date" : undefined}
              onClick={() =>
                update({
                  ...log,
                  days: active
                    ? log.days.filter((d) => d !== day)
                    : [...log.days, day],
                })
              }
              className="group flex flex-col items-center gap-2 rounded-lg py-1 text-xs font-medium text-slate-600 enabled:hover:bg-sky-50 disabled:text-slate-400"
            >
              <span>{label[0]}</span>
              <span className="grid size-8 place-items-center rounded-full bg-slate-100 text-sm group-aria-pressed:bg-sky-700 group-aria-pressed:text-white group-aria-[current=date]:ring-2 group-aria-[current=date]:ring-cyan-500 group-aria-[current=date]:ring-offset-2">
                {active ? <PiCheckBold aria-hidden size={17} /> : day?.split("-")[2]}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        {failed
          ? "Changes can’t be saved in this browser."
          : `Tap a day to log study on this device. ${practice ? "Flashcards and practice questions" : "Finished flashcard sessions"} count automatically.`}
      </p>
    </section>
  );
}
