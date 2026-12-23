"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { PAGES_KEY, parseMarks, parsePages, READ_EVENT, READ_KEY, setPageDone, toggleMark } from "@/lib/course/read-marks";
import { track } from "@/lib/course/track";
import { keyFor } from "@/lib/study/owner";
import { useMemo, useState, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(READ_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(READ_EVENT, onChange);
  };
}

function stored(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/**
 * What a student has ticked off in a course: lessons by topic ID, and pages by
 * topic then page ID. Both are null until known. They are read as the page is
 * drawn, so ticks don't blink out while moving from one page to the next.
 */
export function useDone(courseId: string) {
  const { owner, ready } = useStudy();
  const [failed, setFailed] = useState(false);
  const read = (key: string) => () => (ready ? stored(keyFor(key, owner)) : null);
  const lessons = useSyncExternalStore(subscribe, read(READ_KEY), () => null);
  const ticked = useSyncExternalStore(subscribe, read(PAGES_KEY), () => null);
  const marks = useMemo(() => (lessons === null ? null : (parseMarks(lessons || null)[courseId] ?? {})), [lessons, courseId]);
  const pages = useMemo(() => (ticked === null ? null : (parsePages(ticked || null)[courseId] ?? {})), [ticked, courseId]);

  const changed = (ok: boolean) => {
    setFailed(!ok);
    window.dispatchEvent(new Event(READ_EVENT));
  };
  const lessonDone = (topicId: string) => !!marks && Object.hasOwn(marks, topicId);

  // The change itself, either way. Ticking is not counted as being able to do it.
  function setLesson(topicId: string, done: boolean) {
    if (lessonDone(topicId) === done) return;
    const { ok } = toggleMark(owner, courseId, topicId);
    if (ok) track("lesson_read_changed", { course: courseId, topic: topicId, read: done });
    changed(ok);
  }
  /** `all` is every page the lesson has now: the last one ticked finishes the lesson. */
  function setPage(topicId: string, page: string, done: boolean, all: readonly string[]) {
    const before = lessonDone(topicId);
    const ok = setPageDone(owner, courseId, topicId, page, done, all);
    if (ok) {
      track("lesson_page_changed", { course: courseId, topic: topicId, page, done });
      const after = Object.hasOwn(parseMarks(stored(keyFor(READ_KEY, owner)))[courseId] ?? {}, topicId);
      if (after !== before) track("lesson_read_changed", { course: courseId, topic: topicId, read: after });
    }
    changed(ok);
  }
  return { marks, pages, lessonDone, setLesson, setPage, failed };
}
