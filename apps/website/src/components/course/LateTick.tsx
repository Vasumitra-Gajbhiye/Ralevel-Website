"use client";

import { parseLateTick, type LateTick as Tick } from "@/lib/course/read-marks";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDone } from "./useDone";

// Kept outside the component, so moving on again before anyone knows who is signed in loses nothing.
const waiting: Tick[] = [];

/**
 * Finishes a tick that was pressed before the page could keep it: while it was
 * still loading, or before it was known who is signed in. The press moved on
 * as it should, and carried what it ticked in the address.
 */
export default function LateTick({ courseId, topicId, pages }: { courseId: string; topicId: string; pages: readonly string[] }) {
  const router = useRouter();
  const path = usePathname();
  const { marks, pages: ticked, setLesson, setPage } = useDone(courseId);
  const known = marks !== null && ticked !== null;

  useEffect(() => {
    const late = parseLateTick(window.location.hash);
    if (!late) return;
    waiting.push(late);
    router.replace(path + window.location.search, { scroll: false });
  }, [path, router]);

  useEffect(() => {
    if (!known) return;
    for (const { topicId: topic, page } of waiting.splice(0)) {
      if (!page) setLesson(topic, true);
      else if (topic === topicId && pages.includes(page) && !Object.hasOwn(ticked[topic] ?? {}, page)) setPage(topic, page, true, pages);
    }
    // Only when it becomes known who is here, or another page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, path]);
  return null;
}
