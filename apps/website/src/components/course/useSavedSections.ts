"use client";

import { loadSaved, SAVED_EVENT, toggleSaved, type SavedSection } from "@/lib/course/saved";
import { useStudy } from "@/components/study/StudyAccount";
import { useCallback, useEffect, useState } from "react";

/** Sections this student saved. Null until loaded. */
export function useSavedSections() {
  const { owner, ready } = useStudy();
  const [saved, setSaved] = useState<SavedSection[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const read = () => setSaved(loadSaved(owner));
    read();
    window.addEventListener("storage", read);
    window.addEventListener(SAVED_EVENT, read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener(SAVED_EVENT, read);
    };
  }, [owner, ready]);
  const isSaved = useCallback(
    (course: string, topicId: string, section: string) =>
      !!saved?.some((s) => s.course === course && s.topicId === topicId && s.section === section),
    [saved],
  );
  function toggle(item: Omit<SavedSection, "at">) {
    const result = toggleSaved(owner, item);
    setSaved(result.saved);
    setFailed(!result.ok);
    window.dispatchEvent(new Event(SAVED_EVENT));
    return result.ok;
  }
  return { saved, isSaved, toggle, failed };
}
