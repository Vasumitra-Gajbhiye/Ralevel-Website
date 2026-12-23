"use client";

import { Bookmark, ChevronDown } from "lucide-react";
import Link from "next/link";
import Tick from "../Tick";
import { useDone } from "../useDone";
import { useSavedSections } from "../useSavedSections";
import { useLessonPosition } from "./LessonPosition";

export type RailSection = { id: string; title: string; pages: { id: string; title: string; scope?: string; href: string }[] };

export type RailProps = {
  /** "cambridge/physics/9702", which ticks are kept under. */
  courseId: string;
  topicId: string;
  chapter: string;
  courseTitle: string;
  courseHref: string;
  /** The chapter's lessons, this one included. */
  lessons: { id: string; title: string; href: string }[];
  /** This lesson's pages, by section. Left out for older notes, which are one page. */
  sections?: RailSection[];
  /** The page that is open. Null on the lesson's own page. */
  page?: string | null;
  /** Quick revision is one page, so its list leads to places on it. */
  quick?: boolean;
  /** Course key with exam years, which saved sections are kept under. */
  savedIn?: string;
};

/** How much of a lesson is ticked off. Pages it no longer has don't count. */
export function useProgress({ courseId, topicId, sections = [] }: Pick<RailProps, "courseId" | "topicId" | "sections">) {
  const { pages, lessonDone } = useDone(courseId);
  const ticked = pages?.[topicId] ?? {};
  const isDone = (page: { id: string }) => Object.hasOwn(ticked, page.id);
  const all = sections.flatMap((section) => section.pages);
  return { known: pages !== null, ticked, isDone, lessonDone, done: all.filter(isDone).length, total: all.length };
}

/** A thin line that fills as pages are ticked off. The count beside it says the same in words. */
export function ProgressLine({ done, total, className = "" }: { done: number; total: number; className?: string }) {
  return (
    <span aria-hidden className={`block overflow-hidden bg-slate-200 ${className}`}>
      <span className="block h-full bg-emerald-600 motion-safe:transition-[width] motion-safe:duration-300" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    </span>
  );
}

// The line that joins one circle to the next, behind both.
const joined = "relative [&:not(:last-child)]:after:absolute [&:not(:last-child)]:after:left-[17px] [&:not(:last-child)]:after:top-1/2 [&:not(:last-child)]:after:h-full [&:not(:last-child)]:after:w-0.5 [&:not(:last-child)]:after:bg-slate-200";
const row = "relative flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 leading-snug text-slate-600 hover:bg-slate-50 hover:text-sky-700 aria-[current=page]:bg-sky-50 aria-[current=page]:font-medium aria-[current=page]:text-sky-900";

/** The chapter's lessons, with this lesson's pages opened out and what is done ticked off. */
export default function LessonRail({
  courseId,
  topicId,
  chapter,
  courseTitle,
  courseHref,
  lessons,
  sections = [],
  page = null,
  quick = false,
  savedIn,
  onChoose,
}: RailProps & { /** Closes a sheet. Given the section, when the link leads to a place on this page. */ onChoose?: (section?: string) => void }) {
  const { active } = useLessonPosition();
  const { isDone, lessonDone, done, total } = useProgress({ courseId, topicId, sections });
  const { saved } = useSavedSections();
  const anySaved = !!saved?.some((s) => s.course === savedIn && s.topicId === topicId);

  const places = (
    <ul className="mb-2 border-l border-slate-200">
      {sections.map((section) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            aria-current={active === section.id ? "location" : undefined}
            onClick={
              onChoose &&
              ((event) => {
                event.preventDefault();
                onChoose(section.id);
              })
            }
            className="-ml-px flex min-h-11 items-center border-l-[3px] border-transparent py-1.5 pl-4 pr-1 leading-snug text-slate-600 hover:text-sky-700 aria-[current=location]:border-cyan-500 aria-[current=location]:font-medium aria-[current=location]:text-sky-800"
          >
            {section.title}
          </a>
        </li>
      ))}
    </ul>
  );

  const parts = sections.map((section) => {
    const here = section.pages.some((p) => p.id === page);
    const count = section.pages.filter(isDone).length;
    const whole = count === section.pages.length;
    return (
      <details key={section.id} open={here} className="group/section border-t border-slate-100">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1.5 font-medium leading-snug text-slate-800 hover:text-sky-700 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">{section.title}</span>
          {whole ? (
            <Tick done />
          ) : (
            <span className="text-xs font-normal tabular-nums text-slate-500">
              <span aria-hidden>
                {count}/{section.pages.length}
              </span>
              <span className="sr-only">
                , {count} of {section.pages.length} done
              </span>
            </span>
          )}
          <ChevronDown aria-hidden size={15} className="shrink-0 text-slate-400 group-open/section:rotate-180 motion-safe:transition-transform" />
        </summary>
        <ol className="pb-2">
          {section.pages.map((p) => (
            <li key={p.id} className={joined}>
              <Link href={p.href} aria-current={p.id === page ? "page" : undefined} onClick={onChoose && (() => onChoose())} className={row}>
                <Tick done={isDone(p)} current={p.id === page} />
                <span className="min-w-0">{p.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      </details>
    );
  });

  return (
    <nav aria-label="Chapter" className="text-sm">
      <p className="mb-2 px-2 font-semibold text-slate-900">{chapter}</p>
      <ul>
        {lessons.map((lesson) => {
          const open = lesson.id === topicId;
          const name = (
            <span className="min-w-0">
              <span className="tabular-nums">{lesson.id}</span> {lesson.title}
            </span>
          );
          if (!open || !sections.length) {
            return (
              <li key={lesson.id} className={joined}>
                <Link href={lesson.href} aria-current={open ? "page" : undefined} onClick={onChoose && (() => onChoose())} className={row}>
                  <Tick done={lessonDone(lesson.id)} current={open} />
                  {name}
                </Link>
              </li>
            );
          }
          return (
            <li key={lesson.id} className="mb-2">
              <Link
                href={lesson.href}
                aria-current={!page && !quick ? "page" : undefined}
                onClick={onChoose && (() => onChoose())}
                className="flex min-h-11 items-center rounded-lg px-2 py-1.5 font-semibold leading-snug text-sky-800 hover:text-sky-700 hover:underline"
              >
                {name}
              </Link>
              {quick ? (
                places
              ) : (
                <>
                  <p className="px-2 pb-1 text-xs tabular-nums text-slate-600">
                    {done} of {total} done
                  </p>
                  <ProgressLine done={done} total={total} className="mx-2 mb-3 h-1.5 rounded-full" />
                  {parts}
                </>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 border-t border-slate-200 px-2 pt-2">
        {anySaved && (
          <Link href="/dashboard#saved" className="flex min-h-11 items-center gap-2 font-medium text-sky-700 hover:underline">
            <Bookmark aria-hidden size={14} fill="currentColor" className="shrink-0" />
            Saved sections
          </Link>
        )}
        <Link href={courseHref} className="flex min-h-11 items-center font-medium text-sky-700 hover:underline">
          All of {courseTitle}
        </Link>
      </div>
    </nav>
  );
}
