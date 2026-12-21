"use client";

import { clientNow } from "@/lib/study/clock";

/** Local pilot only. Says that the date has been moved, and moves it back. */
export default function TestClock({ days }: { days: number }) {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" }).format(clientNow());
  return (
    <div className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 whitespace-nowrap items-center gap-3 rounded-full bg-slate-900 py-1 pl-4 pr-2 text-xs tracking-normal text-white shadow-lg">
      <span>
        Test clock: {day} (+{days})
      </span>
      <a href="/api/practice/clock?days=0" className="flex min-h-9 items-center rounded-full bg-white/15 px-3 font-medium hover:bg-white/25">
        Back to today
      </a>
    </div>
  );
}
