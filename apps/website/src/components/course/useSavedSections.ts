"use client";

import { loadSaved, SAVED_EVENT, toggleSaved, type SavedSection } from "@/lib/course/saved";
import { useCallback, useEffect, useState } from "react";

/** Sections saved on this device. Null until loaded. */
export function useSavedSections() {
  const [saved, setSaved] = useState<SavedSection[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const read = () => setSaved(loadSaved());
    read();
    window.addEventListener("storage", read);
    window.addEventListener(SAVED_EVENT, read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener(SAVED_EVENT, read);
    };
  }, []);
  const isSaved = useCallback(
    (course: string, topicId: string, section: string) =>
      !!saved?.some((s) => s.course === course && s.topicId === topicId && s.section === section),
    [saved],
  );
  function toggle(item: Omit<SavedSection, "at">) {
    const result = toggleSaved(item);
    setSaved(result.saved);
    setFailed(!result.ok);
    window.dispatchEvent(new Event(SAVED_EVENT));
    return result.ok;
  }
  return { saved, isSaved, toggle, failed };
}
