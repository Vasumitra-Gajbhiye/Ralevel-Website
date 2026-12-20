import { guardSection } from "@/lib/admin-access/page-guard";
import { listOutlines } from "@/lib/flashcards/agent/outlines";
import { listPlans } from "@/lib/flashcards/agent/plans";
import { getControl } from "@/lib/flashcards/agent/runs";
import { listHeldDecks } from "@/lib/flashcards/agent/submit";
import { listSubjects } from "@/lib/flashcards/service";
import Link from "next/link";
import HeldDecks from "./HeldDecks";
import OutlineList from "./OutlineList";
import PlanList from "./PlanList";

export const metadata = { title: "Duet | Admin" };

export default async function DuetPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const denied = await guardSection("flashcard-duet");
  if (denied) return denied;

  const { open } = await searchParams;
  const [plans, subjects, control, outlines, held] = await Promise.all([
    listPlans(),
    listSubjects(),
    getControl(),
    listOutlines(open),
    listHeldDecks(),
  ]);
  return (
    <div className="mx-auto max-w-4xl space-y-8 tracking-normal">
      <div>
        <Link
          href="/admin/flashcards"
          className="text-sm text-slate-500 underline-offset-2 hover:underline"
        >
          Flashcards
        </Link>
        <h1 className="mt-1 text-xl font-semibold text-slate-900">Duet</h1>
      </div>
      <PlanList
        plans={plans}
        subjects={subjects}
        paused={control.paused}
        pausedBy={control.pausedBy}
        pauseReason={control.reason}
      />
      <HeldDecks decks={held} />
      <OutlineList outlines={outlines} />
    </div>
  );
}
