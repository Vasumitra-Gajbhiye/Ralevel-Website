"use client";

import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import type { PlanRow } from "@/lib/flashcards/agent/plans";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import AddPlanDialog from "./AddPlanDialog";

function progress(plan: PlanRow): string {
  if (plan.outline === "pending") return "Outline needs approval below";
  if (plan.outline !== "approved") return "Waiting for Duet to submit an outline";
  return `${plan.topicsDone} of ${plan.topicCount} topics done · ${plan.cardsWritten} cards`;
}

export default function PlanList({
  plans,
  subjects,
  paused,
  pausedBy,
  pauseReason,
}: {
  plans: PlanRow[];
  subjects: { slug: string; name: string }[];
  paused: boolean;
  pausedBy: string;
  pauseReason: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  /** The plan last paused or resumed, or "all". */
  const [changing, setChanging] = useState("");
  const [refreshing, startRefresh] = useTransition();
  const working = busy || refreshing;

  async function change(what: string, action: () => Promise<unknown>) {
    setChanging(what);
    setBusy(true);
    try {
      await action();
      startRefresh(() => router.refresh());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 font-semibold text-slate-900">Plans</h2>
        <Button
          variant="outline"
          disabled={working}
          onClick={() => change("all", () => flashcardsApi.pauseDuet(!paused))}
        >
          {working && changing === "all" && <Spinner />}
          {paused ? "Resume all" : "Pause all"}
        </Button>
        <AddPlanDialog subjects={subjects} />
      </div>

      {paused && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Paused{pausedBy && ` by ${pausedBy}`}. Duet won&apos;t write anything until you resume.
          {pauseReason && ` Reason: ${pauseReason}`}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {plans.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No plans yet. Add a syllabus for Duet to write decks for.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {plans.map((plan) => (
              <li key={plan.id} className="flex items-center gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    {plan.subjectName} · {plan.board} {plan.level} · {plan.code}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {!plan.active && "Paused · "}
                    {progress(plan)} · {plan.cardsPerPoint} per point
                  </p>
                  {plan.note && (
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-600">{plan.note}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={working}
                  onClick={() => change(plan.id, () => flashcardsApi.setPlanActive(plan.id, !plan.active))}
                >
                  {working && changing === plan.id && <Spinner />}
                  {plan.active ? "Pause" : "Resume"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
