"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { LessonView } from "@/lib/course/urls";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useLessonPosition } from "./LessonPosition";
import LessonRail, { type RailProps } from "./LessonRail";

const VIEWS: { id: LessonView; label: string; short?: string }[] = [
  { id: "full", label: "Notes" },
  { id: "quick", label: "Quick revision", short: "Quick" },
];
const tab =
  "flex min-h-[52px] items-center border-b-[3px] border-transparent pt-[3px] text-slate-600 hover:text-sky-700 aria-[current=page]:border-cyan-500 aria-[current=page]:text-sky-700";

/**
 * Stays below the site header while reading. Switching view keeps the section,
 * so a student can check the full explanation and come straight back.
 */
export default function LessonBar({
  view,
  hrefs,
  rail,
  practiceHref,
}: {
  view: LessonView;
  hrefs: Record<LessonView, string> | null;
  rail: RailProps;
  /** Left out when the lesson has no questions. */
  practiceHref?: string;
}) {
  const { active } = useLessonPosition();
  const [open, setOpen] = useState(false);
  const chosen = useRef<string | null>(null);
  const current = rail.sections.find((section) => section.id === active);
  return (
    <div className="z-20 -mx-5 border-b border-slate-200 bg-white/95 px-5 backdrop-blur [@media(min-height:480px)]:sticky [@media(min-height:480px)]:top-[73px] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <div className="flex min-h-[52px] items-center justify-between gap-3">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="flex min-h-11 min-w-0 items-center gap-1.5 text-left text-sm font-medium text-slate-700 hover:text-sky-700 lg:hidden">
            <span className="sr-only">Syllabus and sections. </span>
            <span className="truncate">{current?.title ?? `${rail.topicId} sections`}</span>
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
            <SheetTitle>Syllabus</SheetTitle>
            <SheetDescription className="sr-only">Lessons in this chapter and sections in this lesson</SheetDescription>
            <div className="mt-4">
              <LessonRail
                {...rail}
                onChoose={(id) => {
                  chosen.current = id;
                  setOpen(false);
                }}
              />
            </div>
          </SheetContent>
        </Sheet>
        {hrefs && (
          <nav aria-label="Lesson view" className="flex shrink-0 gap-4 text-sm font-medium sm:gap-6">
            {VIEWS.map(({ id, label, short }) => (
              <Link
                key={id}
                href={hrefs[id] + (active ? `#${active}` : "")}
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
    </div>
  );
}
