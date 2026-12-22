"use client";

import { track } from "@/lib/course/track";
import { BEAT_MS, newMeter, step, type MeterInput } from "@/lib/study/active-time";
import { useEffect } from "react";

const USE = ["keydown", "pointerdown", "pointermove", "touchstart", "wheel", "scroll"] as const;

/**
 * Counts the seconds a lesson or a practice set was really in use, and records
 * them a few at a time. Nothing about what was read, typed or chosen.
 */
export default function ActiveTime({ place, course, topic }: { place: "lesson" | "practice"; course?: string; topic?: string }) {
  useEffect(() => {
    let meter = newMeter(document.visibilityState === "visible", document.hasFocus());
    let owed = 0;
    const flush = (at: number) => {
      const seconds = Math.floor(owed / 1000);
      if (seconds < 1) return;
      owed -= seconds * 1000;
      track("active_time", { course, id: `${place}-${Math.floor(at / 1000)}`, place, seconds, ...(topic && { topic }) });
    };
    const feed = (type: MeterInput["type"]) => {
      const at = Date.now();
      const next = step(meter, { type, at });
      meter = next.meter;
      owed += next.ms;
      if (type !== "use") flush(at);
    };
    // Pointer moves and scrolls arrive in floods. One a second is enough to know the page is in use.
    let last = 0;
    const onUse = () => {
      const at = Date.now();
      if (at - last < 1000) return;
      last = at;
      feed("use");
    };
    const onVisible = () => feed(document.visibilityState === "visible" ? "show" : "hide");
    const onFocus = () => feed("focus");
    const onBlur = () => feed("blur");
    const onLeave = () => feed("leave");
    for (const name of USE) window.addEventListener(name, onUse, { passive: true, capture: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onLeave);
    const timer = window.setInterval(() => feed("beat"), BEAT_MS);
    return () => {
      feed("leave");
      window.clearInterval(timer);
      for (const name of USE) window.removeEventListener(name, onUse, { capture: true });
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [place, course, topic]);
  return null;
}
