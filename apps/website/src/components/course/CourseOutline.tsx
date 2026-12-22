"use client";

import type { ViewChapter, ViewStage, ViewTopic } from "@/lib/course/view";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { useReadMarks } from "./useReadMarks";
import { useReading } from "./useReading";

// Restores open chapters before the browser puts the scroll position back.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Said in words, so nobody has to tell the two kinds of lesson apart by colour. */
export const KIND = { interactive: "Interactive lesson", older: "Older notes" };

function TopicRow({ topic, last, read, kinds }: { topic: ViewTopic; last: boolean; read: boolean; kinds: boolean }) {
  if (!topic.href) return null;
  return (
    <Link
      href={topic.href}
      className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-sky-50"
    >
      <span className="w-9 shrink-0 text-sm tabular-nums text-slate-500">{topic.id}</span>
      <span className="min-w-0 flex-1 break-words font-medium text-slate-800 group-hover:text-sky-700">
        {topic.title}
        {last && (
          <span className="ml-2 whitespace-nowrap rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-medium text-cyan-900">
            Last opened
          </span>
        )}
        {read && (
          <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap text-xs font-normal text-slate-600">
            <Check aria-hidden size={13} />
            Read
          </span>
        )}
        {kinds && (
          <span className={"block text-xs font-normal " + (topic.interactive ? "text-sky-800" : "text-slate-600")}>
            {topic.interactive ? KIND.interactive : KIND.older}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden size={17} className="shrink-0 text-slate-400 group-hover:text-sky-700" />
    </Link>
  );
}

const number = "w-9 shrink-0 text-sm font-medium tabular-nums text-sky-700";
const title = "min-w-0 flex-1 break-words font-semibold tracking-tight text-slate-900";

function Chapter({
  chapter,
  open,
  onToggle,
  last,
  marks,
  kinds,
}: {
  chapter: ViewChapter;
  open: boolean;
  onToggle: (open: boolean) => void;
  last?: string;
  marks: Record<string, number> | null;
  kinds: boolean;
}) {
  const lessons = chapter.topics.filter((topic) => topic.href);
  // One lesson needs no second click.
  if (lessons.length === 1) {
    return (
      <li className="p-2">
        <p className="flex min-h-11 items-center gap-3 px-3">
          <span className={number}>{chapter.id}</span>
          <span className={title}>{chapter.title}</span>
        </p>
        <TopicRow topic={lessons[0]} last={lessons[0].id === last} read={!!marks && Object.hasOwn(marks, lessons[0].id)} kinds={kinds} />
      </li>
    );
  }
  return (
    <li>
      <details open={open} onToggle={(e) => onToggle(e.currentTarget.open)} className="group/chapter p-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-3 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <span className={number}>{chapter.id}</span>
          <span className={title}>{chapter.title}</span>
          <span className="hidden shrink-0 text-sm text-slate-500 sm:inline">{plural(lessons.length, "lesson")}</span>
          <ChevronDown
            aria-hidden
            size={18}
            className="shrink-0 text-slate-400 group-open/chapter:rotate-180 motion-safe:transition-transform"
          />
        </summary>
        <ul className="mt-1">
          {lessons.map((topic) => (
            <li key={topic.id}>
              <TopicRow topic={topic} last={topic.id === last} read={!!marks && Object.hasOwn(marks, topic.id)} kinds={kinds} />
            </li>
          ))}
          {chapter.href && (
            <li>
              <Link
                href={chapter.href}
                className="flex min-h-11 items-center rounded-xl py-2 pl-[60px] pr-3 text-sm font-medium text-sky-700 hover:underline"
              >
                Chapter overview
                <span className="sr-only">: {chapter.title}</span>
              </Link>
            </li>
          )}
        </ul>
      </details>
    </li>
  );
}

/** The ordered syllabus. Chapters without any lesson are listed by the page. */
export default function CourseOutline({ courseId, stages }: { courseId: string; stages: ViewStage[] }) {
  const reading = useReading(courseId);
  const { marks } = useReadMarks(courseId);
  const available = stages.map((stage) => ({
    ...stage,
    chapters: stage.chapters.filter((c) => c.topics.some((t) => t.href)),
  }));
  const folding = available.flatMap((s) => s.chapters.filter((c) => c.topics.filter((t) => t.href).length > 1));
  const [open, setOpen] = useState<string[]>(() => folding.slice(0, 1).map((c) => c.id));
  const storageKey = `ralevel.openChapters.${courseId}`;

  useBrowserLayoutEffect(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (Array.isArray(saved)) setOpen(saved.filter((id) => typeof id === "string"));
    } catch {
      /* Chapters start closed without storage. */
    }
  }, [storageKey]);

  // Several chapters can report a toggle before the next render.
  function update(change: (open: string[]) => string[]) {
    setOpen((current) => {
      const next = change(current);
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* Only this view remembers. */
      }
      return next;
    });
  }
  function toggle(id: string, isOpen: boolean) {
    if (open.includes(id) === isOpen) return;
    update((current) => [...current.filter((o) => o !== id), ...(isOpen ? [id] : [])]);
  }

  // Only worth saying when the course has both kinds.
  const kinds = stages.some((s) => s.chapters.some((c) => c.topics.some((t) => t.interactive)));
  const allOpen = folding.every((c) => open.includes(c.id));
  const groups = available.filter((stage) => stage.chapters.length > 0);
  return (
    <section aria-labelledby="syllabus">
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <h2 id="syllabus" className="study-section">
          Syllabus
        </h2>
        {folding.length > 1 && (
          <button
            type="button"
            onClick={() => update(() => (allOpen ? [] : folding.map((c) => c.id)))}
            className="min-h-11 rounded-lg px-2 text-sm font-medium text-sky-700 hover:underline"
          >
            {allOpen ? "Close all" : "Open all"}
          </button>
        )}
      </div>
      {groups.map((stage) => (
        <div key={stage.id} className="mb-6 last:mb-0">
          {stages.length > 1 && (
            <h3 className="mb-2 text-sm font-semibold text-slate-600">{stage.label}</h3>
          )}
          <ol className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {stage.chapters.map((chapter) => (
              <Chapter
                key={chapter.id}
                chapter={chapter}
                open={open.includes(chapter.id)}
                onToggle={(isOpen) => toggle(chapter.id, isOpen)}
                last={reading?.topicId}
                marks={marks}
                kinds={kinds}
              />
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
