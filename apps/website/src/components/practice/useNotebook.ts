"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { loadLog, localToday } from "@/lib/course/practice/log";
import { notebookEvents } from "@/lib/course/practice/notebook-events";
import type { Notebook } from "@/lib/course/practice/notebook-types";
import { track } from "@/lib/course/track";
import { clientNow } from "@/lib/study/clock";
import { SYNCED_EVENT } from "@/lib/study/device";
import { browserTimeZone, type Owner } from "@/lib/study/owner";
import { useCallback, useEffect, useRef, useState } from "react";
import { post } from "./usePracticeSession";

/** The most the server reads from a guest at once. */
const MAX_ANSWERS = 500;

/**
 * What a student has missed in one course, and when to check it again.
 * `initial` is what the server already read for an account.
 */
export function useNotebook(
  course: string | undefined,
  { detail, explicitEdition, initial = null }: { detail?: boolean; explicitEdition?: boolean; initial?: Notebook | null } = {},
) {
  const { owner, ready, synced } = useStudy();
  // Kept with whose it is, so switching account never shows the last student's.
  const [held, setHeld] = useState<{ owner: Owner; notebook: Notebook } | null>(null);
  const notebook = held ? (held.owner === owner ? held.notebook : null) : initial;
  const [failedFor, setFailedFor] = useState<Owner | undefined>();
  const failed = failedFor === owner;
  const latest = useRef(initial);
  /** Only the newest request may change the page. */
  const [turn] = useState({ count: 0 });

  const load = useCallback(async () => {
    if (!course) return;
    const mine = ++turn.count;
    const settle = (next: Notebook | null, failed = false) => {
      if (mine !== turn.count) return;
      if (next) {
        setHeld({ owner, notebook: (latest.current = next) });
        // Due checks, delayed answers and cleared ideas, as the server classed them. Each counts once.
        for (const { event, props } of notebookEvents(course, next)) track(event, props);
      }
      setFailedFor(failed ? owner : undefined);
    };
    const today = localToday(clientNow());
    try {
      const answers = owner
        ? undefined
        : loadLog()
            .filter((a) => a.course === course)
            .slice(-MAX_ANSWERS)
            .map(({ course: _, ...answer }) => answer);
      // Nothing answered yet, so there is nothing to ask the server.
      if (answers && !answers.length) return settle({ today, items: [], evidence: { answered: 0, right: 0 } });
      settle(
        await post<Notebook>("notebook", {
          course,
          today,
          detail,
          explicitEdition,
          ...(owner ? { account: owner, timeZone: browserTimeZone() } : { answers }),
        }),
      );
    } catch {
      settle(null, true);
    }
  }, [course, detail, explicitEdition, owner, turn]);

  // An account's answers from other devices, or from offline, arrive first.
  const go = ready && synced;
  useEffect(() => {
    if (!go) return;
    void load();
    const onVisible = () => {
      // Left open overnight, "tomorrow" has become today.
      if (document.visibilityState === "visible" && latest.current?.today !== localToday(clientNow())) void load();
    };
    const onSynced = () => void load();
    window.addEventListener(SYNCED_EVENT, onSynced);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      turn.count++;
      window.removeEventListener(SYNCED_EVENT, onSynced);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [go, load, turn]);

  return { notebook, failed: failed && !notebook, stale: failed && !!notebook, reload: load };
}
