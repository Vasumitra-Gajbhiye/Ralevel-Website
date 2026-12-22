"use client";

import { readingLabel } from "@/lib/course/reading";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useReading } from "./useReading";

/** The page's one main action: resume the last lesson, or start the first. */
export default function StartCard({
  courseId,
  lessons,
  scope,
}: {
  courseId: string;
  /** The page's published lessons in order. Only these can be resumed. */
  lessons: { id: string; title: string; href: string }[];
  /**
   * What the lessons here belong to, such as the level, exam years and how many topics.
   * Given when the page has both written lessons and older notes, and `lessons` holds only the written ones.
   */
  scope?: string[];
}) {
  const reading = useReading(courseId);
  const first = lessons[0];
  const last = reading && lessons.find((lesson) => lesson.id === reading.topicId);
  // The page's own link keeps its exam years. The reading adds the view and section.
  const quick = reading && /[?&]view=quick\b/.test(reading.path) ? (last?.href.includes("?") ? "&" : "?") + "view=quick" : "";
  const resume = last && {
    href: last.href + quick + (/#.*$/.exec(reading.path)?.[0] ?? ""),
    label: readingLabel(reading),
  };
  if (!first) return null;
  const label = resume ? "Continue" : "Start here";
  return (
    <section
      aria-label={label}
      className={
        "flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 " +
        (scope ? "bg-cyan-50" : "bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100")
      }
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-sky-800">{scope ? scope.join(" · ") : label}</p>
        <p className="mt-1 break-words text-lg font-semibold tracking-tight text-slate-900">
          {resume ? resume.label : `${first.id} ${first.title}`}
        </p>
      </div>
      <Link
        href={resume ? resume.href : first.href}
        className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800"
      >
        {resume ? "Resume notes" : scope ? "Start lesson" : "Open lesson"}
        <ArrowRight size={17} aria-hidden />
      </Link>
    </section>
  );
}
