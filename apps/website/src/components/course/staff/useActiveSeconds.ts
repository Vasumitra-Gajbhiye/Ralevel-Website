"use client";

import { useCallback, useEffect, useRef } from "react";

/** After this long without a key, scroll or tap, the person has probably stopped reading. */
const IDLE_MS = 90_000;

/** Seconds spent working on this page. Pauses in a hidden tab or when nobody is there. */
export function useActiveSeconds() {
  const total = useRef(0);
  useEffect(() => {
    let last = Date.now();
    let active = Date.now();
    const seen = () => (active = Date.now());
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, seen, { passive: true, capture: true }));
    const timer = setInterval(() => {
      const now = Date.now();
      if (!document.hidden && now - active < IDLE_MS) total.current += now - last;
      last = now;
    }, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, seen, { capture: true }));
    };
  }, []);
  return useCallback(() => Math.round(total.current / 1000), []);
}
