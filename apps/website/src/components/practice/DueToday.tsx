"use client";

import { nextCheck } from "@/lib/course/practice/notebook-types";
import { reviewHref } from "@/lib/course/practice/urls";
import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useNotebook } from "./useNotebook";

/** On the home page, the questions a student was asked to come back to. Empty on every other day. */
export default function DueToday({ course }: { course: string }) {
  const { notebook } = useNotebook(course);
  const check = notebook && nextCheck(notebook.items, notebook.today);
  if (!check) return null;
  const due = check.batch;
  const topics = [...new Set(due.map((item) => item.topicId))];
  return (
    <Link
      href={reviewHref({ course, topics, review: due.map((item) => item.skill), from: "home" })}
      // Opening a practice address starts a set, so it waits for a tap.
      prefetch={false}
      className="mt-5 flex min-h-12 items-center gap-3 rounded-xl bg-cyan-50 px-4 py-3 text-sm text-sky-900 hover:underline"
    >
      <RotateCcw size={17} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <strong className="font-semibold">{check.title}</strong>
        <span className="block break-words text-slate-600">{check.scope ? `${check.scope}. ${check.opens}` : check.why}</span>
      </span>
      <ArrowRight size={17} className="shrink-0" aria-hidden />
    </Link>
  );
}
