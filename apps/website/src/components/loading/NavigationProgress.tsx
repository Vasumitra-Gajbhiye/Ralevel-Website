"use client";

import { announceNavigation, fullLoadTarget, onNavigation, pageOf } from "@/lib/navigation/pending";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Most pages open sooner than this, and then no bar shows at all. */
const SHOW_AFTER = 120;
/** A move can end where it began, for example when a page sends the student back. */
const GIVE_UP_AFTER = 10_000;

/** A thin bar at the top of the window while the next page is on its way. */
export default function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const timers = useRef<number[]>([]);
  const here = pathname + (search && `?${search}`);
  const current = useRef(here);

  useEffect(() => {
    // The router reports from inside a transition. A timer keeps the bar out of it, or it would wait for the page too.
    const later = (run: () => void, after: number) => timers.current.push(window.setTimeout(run, after));
    const clear = () => {
      timers.current.forEach(window.clearTimeout);
      timers.current = [];
    };
    const reset = () => {
      clear();
      setState("idle");
    };
    const stop = onNavigation(({ href }) => {
      clear();
      const page = pageOf(href, window.location.href);
      // A jump within the page, or a link to where the student already is.
      if (!page || page === current.current) return void later(reset, 0);
      later(() => setState("loading"), SHOW_AFTER);
      later(reset, GIVE_UP_AFTER);
    });
    // Runs after React's own handlers, which stop the click when the router takes it.
    const onClick = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a") : null;
      if (!anchor?.href) return;
      const { href, target } = anchor;
      const page = fullLoadTarget(event, { href, target, download: anchor.hasAttribute("download") }, window.location.href);
      if (page) announceNavigation(page, "push");
    };
    // Coming back to a page the browser kept would otherwise show the bar it left with.
    const onShow = (event: PageTransitionEvent) => event.persisted && reset();
    window.addEventListener("click", onClick);
    window.addEventListener("pageshow", onShow);
    return () => {
      stop();
      clear();
      window.removeEventListener("click", onClick);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  // Arrived.
  useEffect(() => {
    if (current.current === here) return;
    current.current = here;
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    setState((now) => (now === "loading" ? "done" : "idle"));
  }, [here]);

  useEffect(() => {
    if (state !== "done") return;
    const timer = window.setTimeout(() => setState("idle"), 300);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (state === "idle") return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
    >
      <div className={`navigation-progress ${state === "done" ? "navigation-progress-done" : ""}`} />
    </div>
  );
}
