"use client";

import { track } from "@/lib/course/track";
import { useEffect, useRef } from "react";

/** Counts a lesson opened, and each switch between the full and quick versions. */
export default function TrackLesson({ course, topic, view }: { course: string; topic: string; view: "full" | "quick" }) {
  const shown = useRef<string>(undefined);
  useEffect(() => {
    if (shown.current === `${topic} ${view}`) return;
    const same = shown.current?.startsWith(`${topic} `);
    shown.current = `${topic} ${view}`;
    track(same ? "lesson_view_switched" : "lesson_opened", { course, topic, view });
  }, [course, topic, view]);
  return null;
}
