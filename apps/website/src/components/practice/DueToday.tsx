import type { Suggestion } from "@/lib/study-dashboard";
import { PiArrowCounterClockwise, PiArrowRightBold, PiPencilSimpleLine } from "react-icons/pi";
import Link from "next/link";

/**
 * On the home page, the one piece of practice to go back to: a set left part
 * way, or the questions a student was asked to come back to. The wording is
 * the dashboard's, so both say the same about the same work.
 */
export default function DueToday({ task }: { task: Suggestion }) {
  const Icon = task.kind === "set" ? PiPencilSimpleLine : PiArrowCounterClockwise;
  return (
    <Link
      href={task.href}
      // Opening a practice address starts a set, so it waits for a tap.
      prefetch={false}
      className="mt-5 flex min-h-12 items-center gap-3 rounded-xl bg-cyan-50 px-4 py-3 text-sm text-sky-900 hover:underline"
    >
      <Icon size={18} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <strong className="font-semibold">{task.title}</strong>
        <span className="block break-words text-slate-600">{task.detail}</span>
      </span>
      <PiArrowRightBold size={17} className="shrink-0" aria-hidden />
    </Link>
  );
}

/** Work that is ready as well. Named, counted and one tap away, without taking the first place. */
export function AlsoReady({ task }: { task: Suggestion }) {
  return (
    <p className="mt-2 px-4 text-sm text-slate-700">
      {task.kind === "set" ? "Also waiting: " : "Also ready today: "}
      <Link href={task.href} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-sky-800 underline underline-offset-4">
        {task.title}
      </Link>
      {task.scope && <span className="text-slate-600"> · {task.scope}</span>}
    </p>
  );
}
