"use client";

import { readingLabel } from "@/lib/course/reading";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useReading } from "./useReading";

/** The page's one main action: resume the last lesson, or start the first. */
export default function StartCard({
  courseId,
  first,
  within,
}: {
  courseId: string;
  first: { title: string; href: string };
  /** Only resume lessons in this list, e.g. the ones in a chapter. */
  within?: string[];
}) {
  const reading = useReading(courseId);
  const resume = reading && (!within || within.includes(reading.topicId)) ? reading : null;
  return (
    <section
      aria-label={resume ? "Continue" : "Start here"}
      className="flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-sky-800">{resume ? "Continue" : "Start here"}</p>
        <p className="mt-1 break-words text-lg font-semibold tracking-tight text-slate-900">
          {resume ? readingLabel(resume) : first.title}
        </p>
      </div>
      <Link
        href={resume ? resume.path : first.href}
        className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800"
      >
        {resume ? "Resume notes" : "Open lesson"}
        <ArrowRight size={17} aria-hidden />
      </Link>
    </section>
  );
}
