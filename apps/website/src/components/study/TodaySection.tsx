import { plural } from "@/lib/flashcards/browse";
import type { Today } from "@/lib/study/activity";
import { dueWording } from "@/lib/study/days";
import { Flame } from "lucide-react";
import Link from "next/link";
import GoalLine from "./GoalLine";

/** What's due, the streak and today's goal. */
export default function TodaySection({
  today,
  dueNow,
  nextDue,
  now,
}: {
  today: Today;
  dueNow: number;
  nextDue: Date | null;
  now: Date;
}) {
  return (
    <section aria-labelledby="today" className="space-y-4">
      <h2 id="today" className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Today
      </h2>
      {dueNow > 0 ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="text-2xl font-bold text-slate-900">{plural(dueNow, "card")} due</p>
          <Link href="/flashcards/review" className="inline-flex h-12 items-center rounded-full bg-blue-600 px-8 font-semibold text-white transition hover:bg-blue-700">
            Review now
          </Link>
        </div>
      ) : (
        <div>
          <p className="text-2xl font-bold text-slate-900">All caught up</p>
          {nextDue && (
            <p className="mt-1 text-slate-500">
              Next cards due {dueWording(nextDue, now, today.timeZone)}
            </p>
          )}
        </div>
      )}
      {today.streak > 0 && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
          <Flame aria-hidden className="h-4 w-4 text-orange-500" />
          {today.streak === 1 ? "1-day streak" : `${today.streak}-day streak`}
        </p>
      )}
      <GoalLine goal={today.goal} doneToday={today.doneToday} />
    </section>
  );
}
