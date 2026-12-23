"use client";

import { track } from "@/lib/course/track";
import { useEffect, useRef } from "react";

/** The lesson with pages this tab showed last. Each of its pages is a page of the site, but one opening. */
let open: string | undefined;

/** Counts a lesson opened, and each switch between the full and quick versions. */
export default function TrackLesson({ course, topic, view, paged = false }: { course: string; topic: string; view: "full" | "quick"; paged?: boolean }) {
  const shown = useRef<string>(undefined);
  useEffect(() => {
    const last = paged ? open : shown.current;
    open = paged ? `${topic} ${view}` : undefined;
    if (last === `${topic} ${view}`) return;
    const same = last?.startsWith(`${topic} `);
    shown.current = `${topic} ${view}`;
    track(same ? "lesson_view_switched" : "lesson_opened", { course, topic, view });
  }, [course, topic, view, paged]);
  return null;
}
