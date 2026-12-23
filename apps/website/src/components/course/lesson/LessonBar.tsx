"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { LessonView } from "@/lib/course/urls";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLessonPosition } from "./LessonPosition";
import LessonRail, { ProgressLine, type RailProps, useProgress } from "./LessonRail";

const VIEWS: { id: LessonView; label: string; short?: string }[] = [
  { id: "full", label: "Notes" },
  { id: "quick", label: "Quick revision", short: "Quick" },
];
const tab =
  "flex min-h-[52px] min-w-11 items-center justify-center border-b-[3px] border-transparent pt-[3px] text-slate-600 hover:text-sky-700 aria-[current=page]:border-cyan-500 aria-[current=page]:text-sky-700";

/**
 * Stays below the site header while reading. On a small screen it opens the
 * list of pages and says how many are done, which the sidebar does on a large
 * one. Switching view keeps the section, so a student can check the full
 * explanation and come straight back.
 */
export default function LessonBar({
  view = "full",
  hrefs,
  rail,
  practiceHref,
  section,
}: {
  view?: LessonView;
  /** Left out for older notes, which have one view. The bar is then only for small screens. */
  hrefs?: Record<LessonView, string>;
  rail: RailProps;
  /** Left out when the lesson has no questions. */
  practiceHref?: string;
  /** The section the open page is in. Quick revision follows its own. */
  section?: string;
}) {
  const { active } = useLessonPosition();
  const { done, total } = useProgress(rail);
  // Quick revision is one page, so it has sections to find and nothing to tick.
  const pages = !rail.quick && total > 0;
  const list = rail.quick ? "Sections" : pages ? "Pages" : "Topics";
  const [open, setOpen] = useState(false);
  const chosen = useRef<string | null>(null);
  const sections = rail.sections ?? [];
  const current = sections.find(({ id }) => id === active);
  const place = active ?? section;
  const bar = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  // How far down the page the bars reach, for anything that stays in view under them (the graph in a lesson).
  // Measured, because the bar wraps at 320px and when zoomed, and the line under it comes and goes.
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      const header = document.querySelector("header")?.getBoundingClientRect().height ?? 73;
      const total = header + (bar.current?.offsetHeight ?? 52) + (line.current?.offsetHeight ?? 0);
      root.style.setProperty("--lesson-top", `${Math.round(total)}px`);
    };
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (bar.current) watch?.observe(bar.current);
    if (line.current) watch?.observe(line.current);
    window.addEventListener("resize", measure);
    return () => {
      watch?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--lesson-top");
    };
  }, [current?.id]);
  return (
    <div ref={bar} className={"relative z-20 -mx-4 mt-6 border-b border-slate-200 bg-white/95 px-4 backdrop-blur [@media(min-height:480px)]:sticky [@media(min-height:480px)]:top-[73px] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 " + (hrefs ? "" : "lg:hidden")}>
      {/* Wraps instead of squeezing, so every name stays whole at 320px and when zoomed. */}
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-3">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="flex min-h-11 shrink-0 items-center gap-1.5 text-left text-sm font-medium text-slate-700 hover:text-sky-700 lg:hidden">
            {list}
            {pages && (
              <span className="tabular-nums text-slate-600">
                <span aria-hidden>
                  {done}/{total}
                </span>
                <span className="sr-only">
                  , {done} of {total} done
                </span>
              </span>
            )}
            <ChevronDown aria-hidden size={16} className="shrink-0" />
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[min(20rem,calc(100%-3rem))] overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] tracking-normal data-[state=open]:duration-200 data-[state=closed]:duration-150 motion-reduce:!animate-none"
            onCloseAutoFocus={(event) => {
              const id = chosen.current;
              chosen.current = null;
              if (!id) return;
              event.preventDefault();
              document.getElementById(id)?.scrollIntoView();
              document.getElementById(`${id}-heading`)?.focus({ preventScroll: true });
            }}
          >
            <SheetTitle>{list}</SheetTitle>
            <SheetDescription className="sr-only">Topics in this chapter, and what you have done</SheetDescription>
            <div className="mt-4">
              <LessonRail
                {...rail}
                onChoose={(id) => {
                  chosen.current = id ?? null;
                  setOpen(false);
                }}
              />
            </div>
          </SheetContent>
        </Sheet>
        {hrefs && (
          <nav aria-label="Lesson view" className="flex shrink-0 gap-2 text-sm font-medium sm:gap-6">
            {VIEWS.map(({ id, label, short }) => (
              <Link
                key={id}
                href={hrefs[id] + (place ? `#${place}` : "")}
                aria-current={view === id ? "page" : undefined}
                aria-label={label}
                className={tab}
              >
                {short && practiceHref ? (
                  <>
                    <span className="sm:hidden">{short}</span>
                    <span className="hidden sm:inline">{label}</span>
                  </>
                ) : (
                  label
                )}
              </Link>
            ))}
            {practiceHref && (
              <Link href={practiceHref} className={tab}>
                Practice
              </Link>
            )}
          </nav>
        )}
      </div>
      {/*
        Where the student is, on its own line so a long title wraps instead of being cut.
        It hangs below the bar without taking space, so the page never moves when the title changes length.
      */}
      {current && (
        <p ref={line} className="absolute inset-x-0 top-full border-b border-slate-200 bg-white/95 px-4 py-1.5 text-xs leading-snug text-slate-600 backdrop-blur sm:px-6 lg:hidden">
          <span className="sr-only">Now reading: section </span>
          {sections.indexOf(current) + 1} of {sections.length} · {current.title}
        </p>
      )}
      {pages && <ProgressLine done={done} total={total} className="absolute inset-x-0 -bottom-px h-0.5 lg:hidden" />}
    </div>
  );
}
