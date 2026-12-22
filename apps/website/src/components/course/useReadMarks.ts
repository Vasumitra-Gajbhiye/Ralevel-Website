"use client";

import { loadMarks, READ_EVENT, toggleMark } from "@/lib/course/read-marks";
import { useStudy } from "@/components/study/StudyAccount";
import { track } from "@/lib/course/track";
import { useEffect, useState } from "react";

/** Lessons this student marked read in a course, by topic ID. Null until loaded. */
export function useReadMarks(courseId: string) {
  const { owner, ready } = useStudy();
  const [marks, setMarks] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const read = () => setMarks(loadMarks(owner)[courseId] ?? {});
    read();
    window.addEventListener("storage", read);
    window.addEventListener(READ_EVENT, read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener(READ_EVENT, read);
    };
  }, [courseId, owner, ready]);
  function toggle(topicId: string) {
    const result = toggleMark(owner, courseId, topicId);
    setMarks(result.marks[courseId] ?? {});
    setFailed(!result.ok);
    // The change itself, either way. Reading is not counted as being able to do it.
    if (result.ok) track("lesson_read_changed", { course: courseId, topic: topicId, read: Object.hasOwn(result.marks[courseId] ?? {}, topicId) });
    window.dispatchEvent(new Event(READ_EVENT));
  }
  return { marks, toggle, failed };
}
