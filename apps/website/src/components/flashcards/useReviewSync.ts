"use client";

import { postReviews, ReviewQueue } from "@/lib/flashcards/reviewQueue";
import type { ReviewInput } from "@/lib/validation/flashcards";
import { useCallback, useEffect, useRef, useState } from "react";

const SEND_AFTER = 3000;

/** Saves ratings a few seconds after they're given, and when the page closes. */
export function useReviewSync() {
  const [queue] = useState(() => new ReviewQueue(postReviews));
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const save = useCallback(async () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setFailed(!(await queue.flush()));
  }, [queue]);

  const add = useCallback(
    (review: ReviewInput) => {
      queue.add(review);
      timer.current ??= window.setTimeout(save, SEND_AFTER);
    },
    [queue, save],
  );

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") queue.flushNow();
    };
    const onLeave = () => queue.flushNow();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
      window.clearTimeout(timer.current);
      timer.current = undefined;
      queue.flushNow();
    };
  }, [queue]);

  return { add, save, failed };
}
