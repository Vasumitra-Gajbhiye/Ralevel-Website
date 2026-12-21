"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { loadPathway, loadReadings, READING_EVENT, type Reading } from "@/lib/course/reading";
import { useEffect, useState } from "react";

/** The last lesson this student opened in a course. Null until loaded. */
export function useReading(courseId: string): Reading | null {
  const [reading, setReading] = useState<Reading | null>(null);
  const { owner, ready } = useStudy();
  useEffect(() => {
    if (!ready) return;
    const read = () => setReading(loadReadings(owner)[courseId] ?? null);
    read();
    window.addEventListener(READING_EVENT, read);
    return () => window.removeEventListener(READING_EVENT, read);
  }, [courseId, owner, ready]);
  return reading;
}

/** The level last chosen for each course on this device. */
export function usePathways(courseIds: string[]) {
  const [pathways, setPathways] = useState<Record<string, "as" | "full">>({});
  const key = courseIds.join();
  useEffect(() => {
    setPathways(
      Object.fromEntries(
        key.split(",").flatMap((id) => {
          const pathway = loadPathway(id);
          return pathway ? [[id, pathway]] : [];
        }),
      ),
    );
  }, [key]);
  return pathways;
}
