import type { Today } from "@/lib/study/activity";
import { dueWording } from "@/lib/study/days";
import { Flame } from "lucide-react";
import GoalLine from "./GoalLine";

/** What's due, the streak and today's goal. */
export default function TodaySection({
  today,
  nextDue,
  now,
}: {
  today: Today;
  nextDue: Date | null;
  now: Date;
}) {
  return (
    <section
      aria-labelledby="today"
      className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6"
    >
      <h2 id="today" className="text-lg font-semibold tracking-tight">
        Daily flashcard goal
      </h2>
      <GoalLine goal={today.goal} doneToday={today.doneToday} />
      {nextDue && (
        <p className="text-sm text-slate-600">
          Next cards due {dueWording(nextDue, now, today.timeZone)}
        </p>
      )}
      {today.streak > 0 && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
          <Flame aria-hidden className="h-4 w-4 text-orange-500" />
          {today.streak === 1 ? "1-day streak" : `${today.streak}-day streak`}
        </p>
      )}
    </section>
  );
}
