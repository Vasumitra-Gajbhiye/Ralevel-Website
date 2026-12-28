"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PiCaretDownBold } from "react-icons/pi";
import { useEffect, useRef, useState } from "react";
import { useLessonPosition } from "./LessonPosition";
import LessonRail, { ProgressLine, type RailProps, useProgress } from "./LessonRail";

/**
 * On a small screen, stays below the site header while reading. It opens the
 * list of pages and says how many are done, which the sidebar does on a large
 * one.
 */
export default function LessonBar({ rail }: { rail: RailProps }) {
  const { active } = useLessonPosition();
  const { done, total } = useProgress(rail);
  // Quick revision is one page, so it has sections to find and nothing to tick.
  const pages = !rail.quick && total > 0;
  const list = rail.quick ? "Sections" : pages ? "Pages" : "Topics";
  const [open, setOpen] = useState(false);
  const chosen = useRef<string | null>(null);
  const sections = rail.sections ?? [];
  const current = sections.find(({ id }) => id === active);
  const bar = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  // How far down the page the bars reach, for anything that stays in view under them (the graph in a lesson).
  // Measured, because the bar grows when zoomed and is gone on a large screen, and the line under it comes and goes.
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
    <div ref={bar} className="relative z-20 -mx-4 mt-6 border-b border-slate-200 bg-white/95 px-4 backdrop-blur [@media(min-height:480px)]:sticky [@media(min-height:480px)]:top-[73px] sm:-mx-6 sm:px-6 lg:hidden">
      <div className="flex min-h-[52px] items-center">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="flex min-h-11 shrink-0 items-center gap-1.5 text-left text-sm font-medium text-slate-700 hover:text-sky-700">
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
            <PiCaretDownBold aria-hidden size={16} className="shrink-0" />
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
      </div>
      {/*
        Where the student is, on its own line so a long title wraps instead of being cut.
        It hangs below the bar without taking space, so the page never moves when the title changes length.
      */}
      {current && (
        <p ref={line} className="absolute inset-x-0 top-full border-b border-slate-200 bg-white/95 px-4 py-1.5 text-xs leading-snug text-slate-600 backdrop-blur sm:px-6">
          <span className="sr-only">Now reading: section </span>
          {sections.indexOf(current) + 1} of {sections.length} · {current.title}
        </p>
      )}
      {pages && <ProgressLine done={done} total={total} className="absolute inset-x-0 -bottom-px h-0.5" />}
    </div>
  );
}
