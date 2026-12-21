"use client";

import { loadPathway, loadReadings, type Reading } from "@/lib/course/reading";
import { useEffect, useState } from "react";

/** The last lesson opened in a course on this device. Null until loaded. */
export function useReading(courseId: string): Reading | null {
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => setReading(loadReadings()[courseId] ?? null), [courseId]);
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
