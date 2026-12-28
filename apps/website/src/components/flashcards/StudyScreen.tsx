"use client";

import { pageAccountsClosed } from "@/lib/physics9702/rehearsal/session";
import { recordStudyDay } from "@/lib/study-days";
import EndScreen, { PRIMARY, SECONDARY } from "@/components/flashcards/EndScreen";
import CardText, { cardSides } from "@/components/flashcards/CardText";
import TodaySummary from "@/components/flashcards/TodaySummary";
import { useReviewSync } from "@/components/flashcards/useReviewSync";
import { plural } from "@/lib/flashcards/browse";
import {
  countRatings,
  finishedCount,
  rateCard,
  RATINGS,
  startSession,
  type Rating,
  type StudySession,
} from "@/lib/flashcards/session";
import type { StudyCard } from "@/lib/flashcards/types";
import type { TodayResponse } from "@/lib/study/types";
import { cn } from "@/lib/utils";
import { PiXBold } from "react-icons/pi";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const RATING_STYLES: Record<Rating, { label: string; className: string }> = {
  forgot: { label: "Forgot", className: "bg-rose-50 text-rose-800 hover:bg-rose-100" },
  almost: { label: "Almost", className: "bg-amber-50 text-amber-900 hover:bg-amber-100" },
  got_it: { label: "Got it", className: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100" },
};

/** What to offer after the last card: the same cards, another page, or nothing. */
type Again = "restart" | { href: string; label: string } | null;

function Finished({
  session,
  exit,
  again,
  signedIn,
  unsaved,
  onSave,
  onRestart,
}: {
  session: StudySession<StudyCard>;
  exit: { href: string; label: string };
  again: Again;
  signedIn: boolean;
  unsaved: boolean;
  onSave: () => Promise<boolean>;
  onRestart: () => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    if (!signedIn) recordStudyDay(null);
  }, [signedIn]);

  const [today, setToday] = useState<TodayResponse | null>(null);

  // Save what's left, then show the streak and goal with these ratings in.
  const saveAndLoad = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      if (!(await onSave()) || !isCurrent()) return;
      try {
        const res = await fetch("/api/study/today", { cache: "no-store" });
        if (res.ok && isCurrent()) setToday((await res.json()) as TodayResponse);
      } catch {
        // The summary is extra; the cards are saved.
      }
    },
    [onSave],
  );

  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    void saveAndLoad(() => current);
    return () => {
      current = false;
    };
  }, [signedIn, saveAndLoad]);
  const counts = countRatings(session);
  const detail = [...RATINGS]
    .reverse()
    .filter((rating) => counts[rating] > 0)
    .map((rating) => `${RATING_STYLES[rating].label} ${counts[rating]}`)
    .join(" · ");

  return (
    <EndScreen
      title={`${plural(session.total, "card")} done`}
      detail={detail}
      summary={today && !unsaved && <TodaySummary today={today} />}
      exit={exit}
    >
      {again === "restart" ? (
        <button type="button" onClick={onRestart} className={SECONDARY}>
          Study again
        </button>
      ) : (
        again && (
          <Link href={again.href} className={SECONDARY}>
            {again.label}
          </Link>
        )
      )}
      {!signedIn && !pageAccountsClosed() && (
        <p className="text-sm text-slate-500">
          <Link
            href={`/sign-in?redirect_url=${encodeURIComponent(pathname)}`}
            className="font-medium text-blue-600 hover:underline"
          >
            Sign in
          </Link>{" "}
          to save your progress and keep a streak.
        </p>
      )}
      {unsaved && (
        <p role="alert" className="text-sm text-rose-700">
          Your progress wasn&apos;t saved.{" "}
          <button
            type="button"
            onClick={() => void saveAndLoad()}
            className="font-medium underline"
          >
            Try again
          </button>
        </p>
      )}
    </EndScreen>
  );
}

/** One card at a time: think, reveal, rate. */
export default function StudyScreen({
  title,
  cards,
  exit,
  signedIn,
  again,
}: {
  title: string;
  cards: StudyCard[];
  exit: { href: string; label: string };
  /** Whether ratings are saved. */
  signedIn: boolean;
  again: Again;
}) {
  const [session, setSession] = useState(() => startSession(cards));
  const [revealed, setRevealed] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const { add, save, failed } = useReviewSync();
  const cardRef = useRef<HTMLDivElement>(null);

  const card = session.queue[0];
  const done = finishedCount(session);

  const show = useCallback((next: StudySession<StudyCard>) => {
    setSession(next);
    setRevealed(false);
    setHintShown(false);
    window.scrollTo(0, 0);
    cardRef.current?.focus({ preventScroll: true });
  }, []);

  const reveal = useCallback(() => {
    setRevealed(true);
    // The button that had focus is about to go; the answer is what to read next.
    cardRef.current?.focus({ preventScroll: true });
  }, []);

  const rate = useCallback(
    (rating: Rating) => {
      if (!card) return;
      const next = rateCard(session, rating);
      // Repeats are practice; only the first try says when to ask again.
      if (signedIn && !(card.id in session.first)) {
        add({ deckId: card.deckId, cardId: card.id, rating, at: Date.now() });
      }
      // Once the last card is rated, the end screen saves what's left.
      show(next);
    },
    [card, session, signedIn, add, show],
  );

  useEffect(() => {
    if (!card) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!revealed) {
        // A focused button or link already answers to Space.
        if (event.key !== " " || (event.target as Element).closest("a, button")) return;
        event.preventDefault();
        reveal();
      } else {
        const rating = RATINGS[Number(event.key) - 1];
        if (event.key === " " || !rating) return;
        event.preventDefault();
        rate(rating);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, revealed, reveal, rate]);

  const sides = card && cardSides(card);
  const hint = card?.type === "basic" ? card.hint : "";

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 tracking-normal">
      <header className="flex items-center gap-4 py-4">
        <Link
          href={exit.href}
          aria-label="Stop studying"
          className="-ml-2 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <PiXBold aria-hidden className="h-5 w-5" />
        </Link>
        <div
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={session.total}
          aria-valuenow={done}
          className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-blue-600 transition-[width] duration-300"
            style={{ width: `${(done / session.total) * 100}%` }}
          />
        </div>
        <span className="text-sm tabular-nums text-slate-500">
          {done} / {session.total}
        </span>
      </header>

      {!card || !sides ? (
        <Finished
          session={session}
          exit={exit}
          again={again}
          signedIn={signedIn}
          unsaved={failed}
          onSave={save}
          onRestart={() => show(startSession(cards))}
        />
      ) : (
        <>
          <div
            ref={cardRef}
            tabIndex={-1}
            aria-live="polite"
            className="my-auto w-full py-8 text-lg outline-none sm:text-xl"
          >
            {card.type === "cloze" ? (
              <CardText className="text-slate-900">{revealed ? sides.back : sides.front}</CardText>
            ) : (
              <>
                <CardText className="font-medium text-slate-900">{sides.front}</CardText>
                {hint && hintShown && !revealed && (
                  <CardText className="mt-6 text-base text-slate-500">{hint}</CardText>
                )}
                {revealed && (
                  <CardText className="mt-6 border-t border-slate-200 pt-6 text-slate-900">
                    {sides.back}
                  </CardText>
                )}
              </>
            )}
            {revealed && card.explanation && (
              <CardText className="mt-6 text-base text-slate-500">{card.explanation}</CardText>
            )}
          </div>

          <footer className="sticky bottom-0 bg-white pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            {revealed ? (
              <div className="grid grid-cols-3 gap-3">
                {RATINGS.map((rating, index) => (
                  <button
                    key={rating}
                    type="button"
                    aria-keyshortcuts={String(index + 1)}
                    onClick={() => rate(rating)}
                    className={cn(
                      "flex h-14 items-center justify-center gap-2 rounded-2xl font-semibold transition",
                      RATING_STYLES[rating].className,
                    )}
                  >
                    {RATING_STYLES[rating].label}
                    <kbd className="hidden text-xs font-normal opacity-60 sm:inline">
                      {index + 1}
                    </kbd>
                  </button>
                ))}
              </div>
            ) : (
              <>
                {hint && !hintShown && (
                  <button
                    type="button"
                    onClick={() => {
                      setHintShown(true);
                      cardRef.current?.focus({ preventScroll: true });
                    }}
                    className="mx-auto mb-3 block px-3 py-1 text-sm font-medium text-slate-500 hover:text-slate-900"
                  >
                    Show hint
                  </button>
                )}
                <button type="button" onClick={reveal} className={PRIMARY}>
                  Show answer
                  <kbd className="ml-2 hidden text-xs font-normal opacity-70 sm:inline">Space</kbd>
                </button>
              </>
            )}
          </footer>
        </>
      )}
    </main>
  );
}
