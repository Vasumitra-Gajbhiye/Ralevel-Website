"use client";

import { loadMarks, READ_EVENT, toggleMark } from "@/lib/course/read-marks";
import { useEffect, useState } from "react";

/** Lessons marked read in a course on this device, by topic ID. Null until loaded. */
export function useReadMarks(courseId: string) {
  const [marks, setMarks] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const read = () => setMarks(loadMarks()[courseId] ?? {});
    read();
    window.addEventListener("storage", read);
    window.addEventListener(READ_EVENT, read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener(READ_EVENT, read);
    };
  }, [courseId]);
  function toggle(topicId: string) {
    const result = toggleMark(courseId, topicId);
    setMarks(result.marks[courseId] ?? {});
    setFailed(!result.ok);
    window.dispatchEvent(new Event(READ_EVENT));
  }
  return { marks, toggle, failed };
}
