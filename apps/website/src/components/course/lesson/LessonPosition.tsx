"use client";

import { loadReadings, saveReading } from "@/lib/course/reading";
import { isSectionId } from "@/lib/course/urls";
import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

type Section = { id: string; title: string };
type Position = {
  /** The section being read, or null above the first one. */
  active: string | null;
  /** Where the student stopped last time, when they opened the lesson at the top. */
  resume: Section | null;
  /** The address names a section this lesson doesn't have. */
  missing: boolean;
};

const PositionContext = createContext<Position>({ active: null, resume: null, missing: false });
export const useLessonPosition = () => useContext(PositionContext);

/** How far down the window a heading must be to count as being read. */
const LINE = 200;

/**
 * Follows the section being read. The address and the saved place keep up
 * without adding a Back step for every section. An address that names a
 * section always wins over the saved place.
 */
export default function LessonPosition({
  courseId,
  topicId,
  title,
  sections,
  children,
}: {
  courseId: string;
  topicId: string;
  title: string;
  sections: Section[];
  children: ReactNode;
}) {
  const path = usePathname();
  const known = JSON.stringify(sections);
  const [position, setPosition] = useState<Position>({ active: null, resume: null, missing: false });
  const active = useRef<string | null>(null);

  useEffect(() => {
    const list: Section[] = JSON.parse(known);
    const before = loadReadings()[courseId];
    const saved = before?.topicId === topicId ? /#(.+)$/.exec(before.path)?.[1] : undefined;
    const last = list.find((s) => s.id === saved) ?? null;
    const hash = window.location.hash.slice(1);
    const named = list.find((s) => s.id === hash) ?? null;

    function remember(section: Section | null) {
      const syllabus = new URLSearchParams(window.location.search).get("syllabus");
      const query = syllabus ? `?syllabus=${encodeURIComponent(syllabus)}` : "";
      saveReading(courseId, {
        path: path + query + (section ? `#${section.id}` : ""),
        title: `${topicId} ${title}`,
        topicId,
        section: section?.title,
        at: Date.now(),
      });
    }

    active.current = named?.id ?? null;
    setPosition({
      active: active.current,
      resume: hash ? null : last,
      missing: isSectionId(hash) && !named && !document.getElementById(hash),
    });
    // Opening the lesson at the top doesn't lose the place reached before.
    remember(named ?? last);

    let frame = 0;
    function follow() {
      frame = 0;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let current: Section | null = null;
      for (const section of list) {
        const top = document.getElementById(section.id)?.getBoundingClientRect().top;
        if (top !== undefined && (top <= LINE || (atEnd && top < window.innerHeight / 2))) current = section;
      }
      if ((current?.id ?? null) === active.current) return;
      active.current = current?.id ?? null;
      setPosition((p) => ({ ...p, active: active.current }));
      const { pathname, search } = window.location;
      window.history.replaceState(null, "", pathname + search + (current ? `#${current.id}` : ""));
      if (current) remember(current);
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(follow);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [courseId, topicId, title, path, known]);

  return <PositionContext value={position}>{children}</PositionContext>;
}
