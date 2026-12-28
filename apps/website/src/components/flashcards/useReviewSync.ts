"use client";

import { PROGRESS_URL } from "@/components/flashcards/useSubjectProgress";
import { forgetAll, personalChanged } from "@/lib/personal-memory";
import { postReviews, ReviewQueue } from "@/lib/flashcards/reviewQueue";
import type { ReviewInput } from "@/lib/validation/flashcards";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const SEND_AFTER = 3000;

/** Saves ratings a few seconds after they're given, and when the page closes. */
export function useReviewSync() {
  const router = useRouter();
  const [queue] = useState(() => new ReviewQueue(postReviews));
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  /** Sends what's waiting. True once everything is saved. */
  const save = useCallback(async () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const ok = await queue.flush();
    setFailed(!ok);
    return ok;
  }, [queue]);

  const add = useCallback(
    (review: ReviewInput) => {
      queue.add(review);
      // What the device remembers is out of date from the first rating.
      forgetAll(PROGRESS_URL);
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
      // Leaving for another page on the site. That page may have loaded before
      // these ratings were saved, so bring its progress and due cards up to date.
      if (queue.pending)
        void queue.flush().then((ok) => {
          if (!ok) return;
          personalChanged();
          router.refresh();
        });
    };
  }, [queue, router]);

  return { add, save, failed };
}
