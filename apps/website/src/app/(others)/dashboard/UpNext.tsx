"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { localToday } from "@/lib/course/practice/log";
import { shortHash, track } from "@/lib/course/track";
import { currentSuggestion, type Suggestion } from "@/lib/study-dashboard";
import { clientNow } from "@/lib/study/clock";
import { keyFor, type Owner } from "@/lib/study/owner";
import { PiArrowRightBold, PiPlusBold, PiShuffleBold, PiSignpost } from "react-icons/pi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const SKIPPED_KEY = "ralevel.skippedToday";
const CARDS_KEY = "ralevel.cardsFollowed";

/** Suggestions put aside today, oldest first. Tomorrow starts afresh. */
function loadSkipped(owner: Owner): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(keyFor(SKIPPED_KEY, owner)) ?? "null");
    if (value?.day !== localToday(clientNow()) || !Array.isArray(value.ids)) return [];
    return value.ids.filter((id: unknown) => typeof id === "string");
  } catch {
    return [];
  }
}

/** What the student chose about their suggestions, once the browser has been read. */
export function useSuggestionState(account: string | undefined) {
  const { owner: known, ready } = useStudy();
  // The study account only exists in the pilot. Each student still has their own choices.
  const owner = known ?? account ?? null;
  const [state, setState] = useState<{ skipped: string[]; cardsDone: boolean } | null>(null);
  useEffect(() => {
    if (!ready) return;
    let cardsDone = false;
    try {
      cardsDone = sessionStorage.getItem(keyFor(CARDS_KEY, owner)) === "1";
    } catch {
      /* Cards simply stay first. */
    }
    setState({ skipped: loadSkipped(owner), cardsDone });
  }, [owner, ready]);

  const skip = useCallback(
    (id: string) => {
      const skipped = [...loadSkipped(owner).filter((s) => s !== id), id];
      setState((now) => ({ cardsDone: !!now?.cardsDone, skipped: [...(now?.skipped ?? []).filter((s) => s !== id), id] }));
      try {
        localStorage.setItem(keyFor(SKIPPED_KEY, owner), JSON.stringify({ day: localToday(clientNow()), ids: skipped }));
      } catch {
        /* Only this page remembers. */
      }
    },
    [owner],
  );
  /** Cards lead once a visit, so practice is never crowded out. */
  const follow = useCallback(
    (suggestion: Suggestion) => {
      if (suggestion.kind !== "cards") return;
      try {
        sessionStorage.setItem(keyFor(CARDS_KEY, owner), "1");
      } catch {
        /* Cards simply stay first. */
      }
    },
    [owner],
  );
  return { state, skip, follow };
}

const action =
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800";

/** One thing to do next, why it's here, and a way to see something else. */
export default function UpNext({
  suggestions,
  settled,
  skipped,
  onSkip,
  onFollow,
  onChooseSubjects,
}: {
  suggestions: Suggestion[];
  /** False until everything that could change the first suggestion is known. */
  settled: boolean;
  skipped: string[];
  onSkip: (id: string) => void;
  onFollow: (suggestion: Suggestion) => void;
  onChooseSubjects: () => void;
}) {
  const [shown, setShown] = useState<string>();
  const [announce, setAnnounce] = useState("");
  // What is on the screen stays put when something arrives later, so the
  // button never changes under a student's finger.
  const next = currentSuggestion(suggestions, skipped, shown);
  // A question kept for today is easy to miss behind something left half done.
  const due = suggestions.find((s) => s.kind === "mistakes" && s.id !== next.id && !skipped.includes(s.id));
  useEffect(() => {
    if (settled) setShown(next.id);
  }, [settled, next.id]);
  // Each suggestion counts as shown once in a visit, however often the page is opened.
  // Its address is not sent: a short number stands for it.
  useEffect(() => {
    if (settled) track("dashboard_suggestion_shown", { id: `${next.kind}-${shortHash(next.id)}`, suggestion: next.kind });
  }, [settled, next.id, next.kind]);

  function skip() {
    const after = currentSuggestion(suggestions, [...skipped.filter((id) => id !== next.id), next.id]);
    onSkip(next.id);
    track("dashboard_suggestion_skipped", { suggestion: next.kind });
    setAnnounce(`Now showing: ${after.title}. ${after.detail}`);
  }

  return (
    <section
      aria-label="Up next"
      aria-busy={!settled}
      className="relative isolate flex min-w-0 flex-col items-start justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-200 p-6 sm:min-h-[272px] sm:px-10 sm:py-8"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-40 [background-image:radial-gradient(#0e91b5_0.9px,transparent_1px)] [background-size:17px_17px] [mask-image:linear-gradient(115deg,transparent_42%,black)]"
      />
      <p className="flex items-center gap-2 text-sm font-semibold text-sky-800">
        <PiSignpost aria-hidden size={17} />
        Up next
      </p>
      {settled ? (
        <>
          <h2 className="mt-3 max-w-full break-words text-2xl font-semibold tracking-tight sm:text-3xl">{next.title}</h2>
          <p className="mb-5 mt-2 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base">{next.detail}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {next.href === "#subjects" ? (
              <button type="button" onClick={onChooseSubjects} className={action}>
                {next.action}
                <PiPlusBold aria-hidden size={17} />
              </button>
            ) : (
              <Link
                className={action}
                href={next.href}
                // Opening a practice address starts a set, so it waits for a tap.
                prefetch={next.href.startsWith("/practice/") ? false : undefined}
                onClick={() => {
                  onFollow(next);
                  track("dashboard_suggestion_followed", { suggestion: next.kind });
                }}
              >
                {next.action}
                <PiArrowRightBold aria-hidden size={17} />
              </Link>
            )}
            {suggestions.length > 1 && (
              <button
                type="button"
                onClick={skip}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl text-sm font-medium text-sky-800 hover:underline"
              >
                <PiShuffleBold aria-hidden size={16} />
                Show something else
              </button>
            )}
          </div>
          {due && (
            <p className="mt-2 text-sm text-slate-700">
              Also ready today:{" "}
              <Link
                href={due.href}
                prefetch={false}
                onClick={() => track("dashboard_suggestion_followed", { suggestion: due.kind })}
                className="inline-flex min-h-11 items-center font-semibold text-sky-800 underline underline-offset-4"
              >
                {due.title}
              </Link>
              {due.scope && <span className="text-slate-600"> · {due.scope}</span>}
            </p>
          )}
        </>
      ) : (
        <>
          <span role="status" className="sr-only">
            Finding your next task
          </span>
          <div aria-hidden className="mt-4 w-full max-w-md space-y-3 motion-safe:animate-pulse">
            <div className="h-8 w-3/4 rounded-lg bg-white/70" />
            <div className="h-5 rounded bg-white/70" />
            <div className="!mt-5 h-12 w-40 rounded-xl bg-white/70" />
          </div>
        </>
      )}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </section>
  );
}
