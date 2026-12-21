"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { saveReading } from "@/lib/course/reading";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Keeps this lesson as the place to resume its course, down to the named
 * section in the URL. Opening a lesson says nothing about finishing it.
 */
export default function RememberLesson({
  courseId,
  topicId,
  title,
  sections,
}: {
  courseId: string;
  topicId: string;
  title: string;
  /** Section titles by anchor. */
  sections: Record<string, string>;
}) {
  const path = usePathname();
  const { owner, ready } = useStudy();
  const known = JSON.stringify(sections);
  useEffect(() => {
    if (!ready) return;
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
        section,
        at: Date.now(),
      });
    }
    remember();
    window.addEventListener("hashchange", remember);
    return () => window.removeEventListener("hashchange", remember);
  }, [courseId, topicId, title, path, known, owner, ready]);
  return null;
}
