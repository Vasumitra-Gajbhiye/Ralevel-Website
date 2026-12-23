"use client";

import { pageOf } from "@/lib/course/reading";
import { nextPage } from "@/lib/course/read-marks";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import Tick from "../Tick";
import { useReading } from "../useReading";
import { ProgressLine, type RailSection, useProgress } from "./LessonRail";

const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 text-base font-semibold text-white hover:bg-sky-800";

/** What is done, the one page to open next, and the whole list. */
export default function LessonPages({
  courseId,
  topicId,
  sections,
  practice,
  next,
}: {
  courseId: string;
  topicId: string;
  sections: RailSection[];
  practice?: ReactNode;
  next?: { id: string; title: string; href: string };
}) {
  const { ticked, isDone, done, total } = useProgress({ courseId, topicId, sections });
  const reading = useReading(courseId);
  const last = reading?.topicId === topicId ? pageOf(reading.path) : null;
  const pages = sections.flatMap((section) => section.pages);
  const to = nextPage(pages, ticked, last);
  const started = done > 0 || pages.some((page) => page.id === last);

  return (
    <>
      <div className="mt-10 max-w-[42rem]">
        <div className="flex items-center gap-4">
          <p className="shrink-0 text-sm font-medium tabular-nums text-slate-700">
            {done} of {total} pages done
          </p>
          <ProgressLine done={done} total={total} className="h-1.5 min-w-0 flex-1 rounded-full" />
        </div>
        {to ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href={to.href} className={button}>
              {started ? "Continue" : "Start"}
              <ArrowRight aria-hidden size={17} />
            </Link>
            <span className="min-w-0 text-base text-slate-600">{to.title}</span>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl bg-emerald-50 p-6">
            <p className="flex items-center gap-3 text-lg font-semibold text-emerald-950">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                <Check size={19} strokeWidth={3.5} />
              </span>
              That’s every page done
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              {practice}
              {next && (
                <Link href={next.href} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-sky-700 hover:underline">
                  Next: {next.id} {next.title}
                  <ArrowRight aria-hidden size={16} className="shrink-0" />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="mt-14 max-w-[42rem] space-y-12">
        {sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="group/section !scroll-mt-40 lg:!scroll-mt-36">
            <h2 id={`${section.id}-heading`} className="mb-3 text-lg font-semibold tracking-tight text-slate-900 group-target/section:text-sky-800">
              {section.title}
            </h2>
            <ol className="rounded-2xl border border-slate-200 p-1.5 group-target/section:border-sky-300">
              {section.pages.map((page) => (
                <li key={page.id}>
                  <Link href={page.href} className="group flex min-h-16 items-center gap-4 rounded-xl px-4 py-3 leading-snug hover:bg-sky-50">
                    <Tick done={isDone(page)} />
                    <span className="min-w-0 text-base font-medium text-slate-800 group-hover:text-sky-700">
                      {page.title}
                      {page.scope && <span className="mt-0.5 block text-sm font-normal text-slate-600">{page.scope}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      {to && practice && <div className="mt-12">{practice}</div>}
    </>
  );
}
