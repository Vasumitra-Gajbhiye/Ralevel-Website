"use client";

import { forget, onPersonalChange, recall, remember, signInStamp } from "@/lib/personal-memory";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useLayoutEffect, useState } from "react";

/**
 * shared: the page as everyone gets it. This is all a guest ever sees.
 * wait: a signed-in student's own part is on its way, and its place is held.
 * done: it has arrived, or it isn't coming.
 */
export type Personal<T> = { phase: "shared" | "wait" | "done"; data: T | null };

/** Then the shared page is shown as it is. An answer that comes later still goes in. */
const GIVE_UP_AFTER = 5000;

// React has nothing to lay out on the server, and says so.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A signed-in student's own part of a page that is built once for everyone. A guest makes no request.
 * With `keep`, the last answer is shown at once on the next visit and then checked.
 */
export function usePersonal<T>(url: string, { keep = false } = {}): Personal<T> {
  const { isLoaded, userId } = useAuth();
  const [state, setState] = useState<Personal<T>>({ phase: "shared", data: null });

  useBeforePaint(() => {
    const stamp = signInStamp(document.cookie);
    if (!stamp) return;
    const data = keep ? recall<T>(url, stamp) : null;
    setState({ phase: data ? "done" : "wait", data });
    const timer = window.setTimeout(
      () => setState((was) => (was.phase === "wait" ? { phase: "done", data: null } : was)),
      GIVE_UP_AFTER,
    );
    return () => window.clearTimeout(timer);
  }, [url, keep]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!userId) {
      if (keep) forget(url);
      setState((was) => (was.phase === "shared" ? was : { phase: "done", data: null }));
      return;
    }
    // Only the newest answer counts. Leaving the page makes every one of them old.
    let newest = 0;
    const load = async () => {
      const mine = ++newest;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as T | null;
        if (mine !== newest) return;
        setState({ phase: "done", data });
        const stamp = signInStamp(document.cookie);
        if (keep && stamp) remember(url, stamp, data);
      } catch {
        // The shared page still works.
        if (mine === newest) setState((was) => ({ ...was, phase: "done" }));
      }
    };
    void load();
    const stop = onPersonalChange(load);
    return () => {
      newest = -1;
      stop();
    };
  }, [isLoaded, userId, url, keep]);

  return state;
}
