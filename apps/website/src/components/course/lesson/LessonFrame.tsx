import type { ReactNode } from "react";
import LateTick from "../LateTick";
import LessonRail, { type RailProps } from "./LessonRail";

/** Notes beside the list of what is in the chapter. On a small screen the list opens from the bar. */
export default function LessonFrame({ rail, children }: { rail: RailProps; children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-x-9 lg:px-8 xl:grid-cols-[296px_minmax(0,1fr)] xl:gap-x-12">
      <LateTick courseId={rail.courseId} topicId={rail.topicId} pages={(rail.sections ?? []).flatMap((s) => s.pages.map((p) => p.id))} />
      {/* A line from the header to the footer, so the list reads as its own column. */}
      <aside className="-mb-20 -mt-10 hidden border-r border-slate-200 pb-20 pr-6 pt-10 lg:block">
        <div className="sticky top-[113px] max-h-[calc(100dvh-137px)] overflow-y-auto pb-4">
          <LessonRail {...rail} />
        </div>
      </aside>
      <article className="min-w-0 text-[17px] leading-[1.75] text-slate-700 [&_.katex-display>.katex]:text-left [&_.katex-display]:my-3">{children}</article>
    </div>
  );
}

/** Said before any teaching nobody has checked. */
export function DraftNote() {
  return (
    <p className="mt-4 inline-flex rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-950">
      Draft. Not yet checked by a Physics reviewer.
    </p>
  );
}
