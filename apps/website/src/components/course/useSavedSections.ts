"use client";

import { loadSaved, revealIn, SAVED_EVENT, takeTarget, toggleSaved, type ResolvedSaved, type SavedReveal, type SavedSection, type SavedTarget } from "@/lib/course/saved";
import { useStudy } from "@/components/study/StudyAccount";
import { useCallback, useEffect, useRef, useState } from "react";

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

const TOUCHES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * For a page that lists saved sections under `#saved`. The lists are drawn
 * only after the saved sections have been read from the browser, so the
 * address alone finds nothing to scroll to. This waits for them, then says
 * which row of which list to show, once for each visit.
 *
 * `groups` are the lists in the order they are drawn, or null until loaded.
 */
export function useSavedReveal(groups: readonly (readonly ResolvedSaved[])[] | null) {
  const { owner, ready } = useStudy();
  const [request, setRequest] = useState<{ target: SavedTarget | null } | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (!ready) return;
    const ask = () => {
      if (window.location.hash !== "#saved") return;
      touched.current = false;
      setRequest({ target: takeTarget(owner) });
    };
    ask();
    const touch = () => {
      touched.current = true;
    };
    window.addEventListener("hashchange", ask);
    for (const type of TOUCHES) window.addEventListener(type, touch, { passive: true });
    return () => {
      // Another owner's request is never carried over.
      setRequest(null);
      window.removeEventListener("hashchange", ask);
      for (const type of TOUCHES) window.removeEventListener(type, touch);
    };
  }, [owner, ready]);

  const found: SavedReveal | null = request && groups ? revealIn(groups, request.target) : null;
  // Nothing saved: there is no row to show, so the request is finished.
  useEffect(() => {
    if (request && groups && !found) setRequest(null);
  }, [request, groups, found]);
  const done = useCallback(() => setRequest(null), []);
  const group = found?.group;
  const row = found?.row;
  const [reveal, setReveal] = useState<{ group: number; row: number; scroll: boolean; onDone: () => void } | null>(null);
  // One object for each request, so a list acts on it once.
  useEffect(() => {
    setReveal(group === undefined || row === undefined ? null : { group, row, scroll: !touched.current, onDone: done });
  }, [group, row, done]);
  /** What the list at this place should show, if anything. */
  return (index: number) => (reveal?.group === index ? reveal : null);
}
