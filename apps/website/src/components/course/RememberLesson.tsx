"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { peekReturn, returnOffer } from "@/lib/course/practice/return-to";
import { loadSessions } from "@/lib/course/practice/session";
import { lessonPathOf, loadReadings, saveReading } from "@/lib/course/reading";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Keeps this lesson as the place to resume its course, down to the page that
 * is open or the named section in the URL. Opening one says nothing about
 * finishing it.
 */
export default function RememberLesson({
  courseId,
  topicId,
  title,
  sections = {},
  page,
  overview = false,
}: {
  courseId: string;
  topicId: string;
  title: string;
  /** Section titles by anchor, in older notes. */
  sections?: Record<string, string>;
  /** Title of the lesson's page that is open. */
  page?: string;
  /** The lesson's own page, which lists the others. Opening it keeps the place reached in one of them. */
  overview?: boolean;
}) {
  const path = usePathname();
  const { owner, ready } = useStudy();
  const known = JSON.stringify(sections);
  useEffect(() => {
    if (!ready) return;
    const before = loadReadings(owner)[courseId];
    if (overview && before?.topicId === topicId && lessonPathOf(before.path) === path) {
      saveReading(owner, courseId, { ...before, at: Date.now() });
      return;
    }
    // Sent here from a question to read one explanation. That isn't where they were reading, so it doesn't replace it.
    if (page && returnOffer(peekReturn(owner, Date.now()), loadSessions(owner), path)) return;
    const titles: Record<string, string> = JSON.parse(known);
    function remember() {
      const anchor = window.location.hash.slice(1);
      const section = Object.hasOwn(titles, anchor) ? titles[anchor] : undefined;
      const syllabus = new URLSearchParams(window.location.search).get("syllabus");
      const query = syllabus ? `?syllabus=${encodeURIComponent(syllabus)}` : "";
      saveReading(owner, courseId, {
        path: path + query + (section ? `#${anchor}` : ""),
        title: `${topicId} ${title}`,
        topicId,
        section: page ?? section,
        at: Date.now(),
      });
    }
    remember();
    window.addEventListener("hashchange", remember);
    return () => window.removeEventListener("hashchange", remember);
  }, [courseId, topicId, title, path, known, page, overview, owner, ready]);
  return null;
}
