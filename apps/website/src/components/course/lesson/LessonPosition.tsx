"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { replaceAddressQuietly } from "@/lib/course/quiet-address";
import type { SectionGoal } from "@/lib/course/lessons/types";
import { loadReadings, saveReading } from "@/lib/course/reading";
import { loadParts, resumePart, savePart } from "@/lib/course/reading-part";
import { peekReturn, returnOffer } from "@/lib/course/practice/return-to";
import { loadSessions } from "@/lib/course/practice/session";
import { isSectionId, type LessonView } from "@/lib/course/urls";
import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

type Section = { id: string; title: string; /** The parts it is divided into, when it has any. */ goals?: SectionGoal[] };
type Position = {
  /** The section being read, or null above the first one. */
  active: string | null;
  /** The part of that section being read, when the section has parts. */
  part: string | null;
  /** Where the student stopped last time, when they opened the lesson at the top. */
  resume: (Section & { /** The part they had reached, if the notes still have it. */ part?: SectionGoal }) | null;
  /** The address names a section this lesson doesn't have. */
  missing: boolean;
};

const PositionContext = createContext<Position>({ active: null, part: null, resume: null, missing: false });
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
  view,
  sections,
  children,
}: {
  courseId: string;
  topicId: string;
  title: string;
  view: LessonView;
  sections: Section[];
  children: ReactNode;
}) {
  const path = usePathname();
  const { owner, ready } = useStudy();
  const known = JSON.stringify(sections);
  const [position, setPosition] = useState<Position>({ active: null, part: null, resume: null, missing: false });
  const active = useRef<string | null>(null);
  const part = useRef<string | null>(null);
  const shown = useRef<LessonView | null>(null);

  useEffect(() => {
    if (!ready) return;
    const list: Section[] = JSON.parse(known);
    const before = loadReadings(owner)[courseId];
    const saved = before?.topicId === topicId ? /#(.+)$/.exec(before.path)?.[1] : undefined;
    const last = list.find((s) => s.id === saved) ?? null;
    const reached = last && resumePart(loadParts(owner)[courseId], { topicId, section: last.id }, last.goals ?? []);
    const hash = window.location.hash.slice(1);
    const named = list.find((s) => s.id === hash) ?? null;
    // An address that names one explanation inside a section. It is left as it is until the reader moves to another section.
    const target = hash && !named ? document.getElementById(hash) : null;
    const around = (target && list.find((s) => document.getElementById(s.id)?.contains(target))) ?? null;
    // Sent here from a question to read one explanation. That isn't where they were reading, so it doesn't replace it.
    let detour = !!returnOffer(peekReturn(owner, Date.now()), loadSessions(owner), path);

    function remember(section: Section | null) {
      const syllabus = new URLSearchParams(window.location.search).get("syllabus");
      const params = new URLSearchParams();
      if (syllabus) params.set("syllabus", syllabus);
      if (view === "quick") params.set("view", view);
      const query = params.size ? `?${params}` : "";
      saveReading(owner, courseId, {
        path: path + query + (section ? `#${section.id}` : ""),
        title: `${topicId} ${title}`,
        topicId,
        section: section?.title,
        at: Date.now(),
      });
    }

    active.current = (named ?? around)?.id ?? null;
    part.current = null;
    setPosition({
      active: active.current,
      part: null,
      resume: hash || !last ? null : { ...last, ...(reached && { part: reached }) },
      missing: isSectionId(hash) && !named && !document.getElementById(hash),
    });
    // Opening the lesson at the top doesn't lose the place reached before.
    if (!detour) remember(named ?? around ?? last);

    // Back and Forward between views restore a scroll position measured on the
    // other view, which can land in the wrong section.
    if (shown.current && shown.current !== view && named) document.getElementById(named.id)?.scrollIntoView();
    shown.current = view;

    let frame = 0;
    function follow() {
      frame = 0;
      // The address already names the other view, so its section isn't ours to change.
      if ((new URLSearchParams(window.location.search).get("view") === "quick") !== (view === "quick")) return;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let current: Section | null = null;
      for (const section of list) {
        const top = document.getElementById(section.id)?.getBoundingClientRect().top;
        if (top !== undefined && (top <= LINE || (atEnd && top < window.innerHeight / 2))) current = section;
      }
      // The part of it reached, for the list of sections and for coming back. Kept on the device only.
      let goal: SectionGoal | null = null;
      for (const g of current?.goals ?? []) {
        const top = document.getElementById(g.id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= LINE) goal = g;
      }
      if ((goal?.id ?? null) !== part.current) {
        part.current = goal?.id ?? null;
        setPosition((p) => ({ ...p, part: part.current }));
        if (current && !detour) savePart(owner, courseId, goal && { topicId, section: current.id, part: goal.id, at: Date.now() });
      }
      if ((current?.id ?? null) === active.current) return;
      // Reading on into another section is reading, not a detour.
      detour = false;
      active.current = current?.id ?? null;
      setPosition((p) => ({ ...p, active: active.current }));
      const { pathname, search } = window.location;
      // Not through the router: that would cancel a link the reader tapped just before scrolling on.
      replaceAddressQuietly(pathname + search + (current ? `#${current.id}` : ""));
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
  }, [courseId, topicId, title, view, path, known, owner, ready]);

  return <PositionContext value={position}>{children}</PositionContext>;
}
