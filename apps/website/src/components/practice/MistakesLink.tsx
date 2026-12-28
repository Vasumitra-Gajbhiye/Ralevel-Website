"use client";

import { countOf, dueDayWording, type Notebook } from "@/lib/course/practice/notebook-types";
import { MISTAKES_HREF } from "@/lib/course/practice/urls";
import { PiArrowCounterClockwiseBold, PiCaretRightBold } from "react-icons/pi";
import Link from "next/link";
import { useNotebook } from "./useNotebook";

function detail(notebook: Notebook) {
  const due = countOf(notebook, "due");
  if (due) return due === 1 ? "1 idea is ready to check" : `${due} ideas are ready to check`;
  const later = notebook.items.find((item) => item.status === "later");
  if (later) return `Next new question ${dueDayWording(later.due, notebook.today)}`;
  return "Nothing to check right now";
}

/** The way to the mistake notebook. Shown once there is something in it. */
export default function MistakesLink({ course, className = "" }: { course: string; className?: string }) {
  const { notebook } = useNotebook(course);
  if (!notebook?.items.length) return null;
  const waiting = countOf(notebook, "due", "later");
  return (
    <Link
      href={MISTAKES_HREF}
      className={`group flex min-h-16 items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 hover:border-sky-300 hover:bg-sky-50 sm:px-5 ${className}`}
    >
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-cyan-100 text-cyan-900">
        <PiArrowCounterClockwiseBold aria-hidden size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-slate-900 group-hover:text-sky-700">Review mistakes</span>
        <span className="block text-sm text-slate-600">{detail(notebook)}</span>
      </span>
      {waiting > 0 && (
        <span className="shrink-0 rounded-full bg-cyan-100 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-cyan-950">
          {waiting}
          <span className="sr-only"> to check again</span>
        </span>
      )}
      <PiCaretRightBold aria-hidden size={18} className="shrink-0 text-slate-400 group-hover:text-sky-700" />
    </Link>
  );
}
