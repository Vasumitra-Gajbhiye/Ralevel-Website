"use client";

import { setOutcome, stillOpen } from "@/lib/course/practice/outcome";
import { lessonReturn, rememberReturn } from "@/lib/course/practice/return-to";
import { type PracticeSession, results, type Results, type SessionItem } from "@/lib/course/practice/session";
import type { Feedback, LessonRef } from "@/lib/course/practice/types";
import GuestNote from "@/components/study/GuestNote";
import { useStudy } from "@/components/study/StudyAccount";
import { setupHref } from "@/lib/course/practice/urls";
import { PiCaretDownBold, PiCheckBold, PiFlagFill, PiMinusBold, PiXBold } from "react-icons/pi";
import Link from "next/link";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { isRequested, keepInView, SETTLE_AFTER_GLIDE_MS, SETTLE_AT_MS, stepsArrival, type StepsRequest, TOUCHES } from "@/lib/course/practice/keep-in-view";
import Outcome from "./Outcome";
import Question, { primary, quiet, secondary } from "./Question";
import { useNotebook } from "./useNotebook";
import type { Practice } from "./usePracticeSession";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

function headline({ attempted, correct, repeats }: Results) {
  if (attempted) return `You got ${correct} of ${attempted} right on the first try.`;
  if (repeats.attempted) return `You got ${repeats.correct} of ${repeats.attempted} repeat questions right.`;
  return "You haven’t answered any questions in this set yet.";
}

/** Everything kept out of the headline, each under its own name. */
function details(r: Results) {
  return [
    r.hinted > 0 && `${r.hinted} answered with a hint`,
    r.skipped > 0 && `${r.skipped} skipped`,
    r.attempted > 0 && r.repeats.attempted > 0 && `${count(r.repeats.attempted, "repeat question")}, ${r.repeats.correct} right`,
    r.retries.attempted > 0 && `${count(r.retries.attempted, "extra question")}, ${r.retries.correct} right`,
    r.flagged > 0 && `${r.flagged} flagged`,
    r.withdrawn > 0 && `${count(r.withdrawn, "question")} taken out because of a mistake`,
  ].filter((text): text is string => !!text);
}

function Status({ item }: { item: SessionItem }) {
  const [Icon, label, tone] = item.withdrawn
    ? ([PiMinusBold, "Taken out", "text-slate-500"] as const)
    : !item.attempt
      ? ([PiMinusBold, "Skipped", "text-slate-600"] as const)
      : item.attempt.correct
        ? ([PiCheckBold, "Right", "text-emerald-800"] as const)
        : ([PiXBold, "Not quite", "text-amber-900"] as const);
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${tone}`}>
      <Icon aria-hidden size={16} />
      {label}
    </span>
  );
}

/** The page address of one answer's row, so a link can open it. */
const rowId = (id: string) => `answer-${id}`;

export default function PracticeResults({
  practice,
  session,
  lesson,
  empty,
  headingRef,
  onOpen,
  onMore,
}: {
  practice: Practice;
  session: PracticeSession;
  lesson?: LessonRef;
  /** No new question was found for the last request. */
  empty: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onOpen: (id: string) => void;
  onMore: (like: string[]) => void;
}) {
  const r = results(session);
  const { explain, feedback } = practice;
  const { owner, behind } = useStudy();
  // What the set changed, from the notebook itself. A right answer can leave an idea open.
  const { notebook } = useNotebook(session.course, { detail: true, explicitEdition: session.explicitEdition });
  const outcome = notebook ? setOutcome(notebook, session) : [];
  const open = stillOpen(outcome);
  const back = lesson && lessonReturn(lesson, session.section);
  // Nothing was right first time. One worked solution is worth more than another set.
  const stuck = r.attempted > 0 && r.correct === 0;
  // Names the mix-up and what to read. A few small requests, only for misses.
  const wanted = r.missed.map((item) => item.ref.id).filter((id) => !feedback[id]).join();
  const ready = practice.busy !== "questions";
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || !wanted) return;
    for (const id of wanted.split(",")) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      void explain(id);
    }
  }, [wanted, ready, explain]);

  const missed = r.missed.map((item) => feedback[item.ref.id]).filter((f): f is Feedback => !!f);
  const same = r.pattern && missed.find((f) => f.misconception?.id === r.pattern!.misconception);
  const read = same ?? missed[0];
  // One next step: the first idea by name. The others are counted, and each keeps its own explanation below.
  const ideas = [...new Set(r.missed.map((item) => item.skill))];
  const firstIdea = read?.skill.id ?? ideas[0];
  const others = ideas.length - 1;
  const oneEach = ideas.map((skill) => r.missed.find((item) => item.skill === skill)!.ref.id);
  const skipped = session.items.find((item) => !item.attempt && !item.withdrawn);
  const setup = setupHref({ course: session.course, topics: session.topics, explicitEdition: session.explicitEdition });
  let place = 0;
  // The first answer of the idea to start with. Its worked solution is the most useful thing on the page,
  // and it sat below two panels and a closed row. One link opens it and goes there.
  const firstMissed = r.missed.find((item) => item.skill === firstIdea) ?? r.missed[0];
  const solutionFirst = stuck && !!firstMissed && !!practice.questions[firstMissed.ref.id];
  const settling = useRef<(() => void) | null>(null);
  useEffect(() => () => settling.current?.(), []);
  const calm = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  /** Sends one part of the page under the header and holds it there while the panels above finish loading. */
  const send = (target: HTMLElement) => {
    target.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
    settling.current?.();
    settling.current = keepInView(
      {
        top: () => target.getBoundingClientRect().top,
        want: () => parseFloat(getComputedStyle(target).scrollMarginTop) || 0,
        scroll: () => target.scrollIntoView({ block: "start", behavior: "auto" }),
      },
      window,
      undefined,
      calm() ? SETTLE_AT_MS : SETTLE_AFTER_GLIDE_MS,
    );
  };

  // The worked steps a student asked for by name. Opening the answer around them isn't enough (BUG-01):
  // the steps were still folded inside it, a second tap away. The request waits for the feedback to
  // arrive, opens the steps, and is then finished.
  const [steps, setSteps] = useState<StepsRequest | null>(null);
  const touched = useRef(false);
  useEffect(() => {
    if (!steps) return;
    touched.current = false;
    const touch = () => {
      touched.current = true;
    };
    for (const type of TOUCHES) window.addEventListener(type, touch, { passive: true });
    return () => {
      for (const type of TOUCHES) window.removeEventListener(type, touch);
    };
  }, [steps]);
  const stepsShown = useCallback((box: HTMLDetailsElement) => {
    // Someone who has scrolled on or tapped elsewhere while it loaded is not pulled back.
    if (stepsArrival(touched.current).move) {
      send(box);
      box.querySelector("summary")?.focus({ preventScroll: true });
    }
    setSteps(null);
    // `send` only reads refs and the window.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const showSolution = (id: string) => {
    const row = document.getElementById(rowId(id));
    const box = row?.querySelector<HTMLDetailsElement>(":scope > details");
    const item = session.items.find((i) => i.ref.id === id);
    if (!row || !box || !item) return;
    // Opening the row asks for its feedback, as pressing it would.
    box.open = true;
    setSteps({ session: session.id, id, revision: item.ref.revision });
    // With the feedback already here the steps open at once, and the page goes straight to them.
    if (feedback[id]) return;
    send(row);
    box.querySelector("summary")?.focus({ preventScroll: true });
  };

  return (
    <>
      {lesson && <p className="text-sm font-medium text-sky-700">{`${lesson.topicId} ${lesson.title}`}</p>}
      <h1 ref={headingRef} tabIndex={-1} className="study-title mt-1 !text-2xl sm:!text-3xl focus:!outline-none">
        {headline(r)}
      </h1>
      {details(r).length > 0 && <p className="mt-2 text-slate-600">{details(r).join(" · ")}</p>}

      <section aria-label="What to do next" className="mt-6 rounded-2xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100 p-5 sm:p-6">
        {r.missed.length > 0 ? (
          <>
            <p className="leading-relaxed text-slate-800">
              {same && `${WORDS[r.pattern!.count] ?? r.pattern!.count} of your answers showed the same mix-up: ${same.misconception!.label}. `}
              {read ? (
                <>
                  Start with <strong className="font-semibold text-slate-900">{read.skill.title}</strong>: read{" "}
                  <Link
                    href={read.explain.href}
                    onClick={() => firstMissed && rememberReturn(owner, { session: session.id, question: firstMissed.ref.id, href: read.explain.href }, Date.now())}
                    className="font-medium text-sky-800 underline underline-offset-4"
                  >
                    {read.explain.title}
                  </Link>
                  , then try a new question on it.
                </>
              ) : (
                "Go over the first idea you missed, then try a new question on it."
              )}
            </p>
            {others > 0 && (
              <p className="mt-1 text-slate-700">
                {count(others, "other idea")} missed. Each has its own worked solution below.
              </p>
            )}
            {solutionFirst && (
              <>
                <p className="mt-3 text-slate-800">Go through one worked solution before more questions. The score above stays as it is.</p>
                <button type="button" className={`${primary} mt-3`} onClick={() => showSolution(firstMissed.ref.id)}>
                  See the worked solution first
                </button>
              </>
            )}
            {empty ? (
              <p role="status" className="mt-4 text-slate-800">
                We couldn’t open more questions just now. Your worked solutions are below.
              </p>
            ) : (
              <div className={`${solutionFirst ? "mt-2" : "mt-4"} flex flex-wrap items-center gap-x-5 gap-y-2`}>
                <button
                  type="button"
                  className={solutionFirst ? secondary : primary}
                  onClick={() => onMore(r.missed.filter((i) => i.skill === firstIdea).map((i) => i.ref.id).slice(0, 1))}
                >
                  {read ? `Practise ${read.skill.title}` : "Practise the first idea"}
                </button>
                {others > 0 && (
                  <button type="button" className={quiet} onClick={() => onMore(oneEach)}>
                    Practise all {ideas.length} ideas
                    <span className="sr-only">, one question on each</span>
                  </button>
                )}
              </div>
            )}
            {!solutionFirst && firstMissed && practice.questions[firstMissed.ref.id] && (
              <button type="button" className={`${quiet} mt-1`} onClick={() => showSolution(firstMissed.ref.id)}>
                See the worked solution first
              </button>
            )}
          </>
        ) : skipped ? (
          <>
            <p className="leading-relaxed text-slate-800">
              {r.attempted ? "Everything you answered was right. " : ""}
              You skipped {count(r.skipped, "question")}. It’s fine to try {r.skipped === 1 ? "it" : "them"} now.
            </p>
            <button type="button" className={`${primary} mt-4`} onClick={() => onOpen(skipped.ref.id)}>
              Answer {r.skipped === 1 ? "it" : "the first one"}
            </button>
          </>
        ) : (
          <>
            <p className="leading-relaxed text-slate-800">
              Everything here was right.{" "}
              {open > 0 &&
                `${count(open, "idea")} ${open === 1 ? "stays" : "stay"} on your list for another day, and the reason is just below. `}
              This is a good place to stop.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              {back ? (
                <Link href={back.href} className={primary}>
                  {back.label}
                </Link>
              ) : (
                <Link href="/dashboard" className={primary}>
                  Finish for now
                </Link>
              )}
              <Link href={setup} className={quiet}>
                Choose another set
              </Link>
            </div>
          </>
        )}
      </section>

      <Outcome lines={outcome} />

      <h2 className="study-section mt-10">Your answers</h2>
      <ol className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
        {session.items.map((item) => {
          const { id } = item.ref;
          const question = practice.questions[id];
          const label = item.retryOf ? "Extra" : `Question ${++place}`;
          const section = lesson?.sections[item.section];
          const row = (
            <>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-slate-900">{label}</span>
                {section && <span className="block text-sm text-slate-600 sm:ml-2 sm:inline">{section}</span>}
              </span>
              {item.flagged && (
                <span className="text-sky-700">
                  <PiFlagFill aria-hidden size={15} />
                  <span className="sr-only">Flagged</span>
                </span>
              )}
              <Status item={item} />
            </>
          );
          if (!item.attempt || !question) {
            return (
              <li key={id} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 sm:px-5">
                {row}
                {!item.attempt && !item.withdrawn && (
                  <button type="button" className={quiet} onClick={() => onOpen(id)}>
                    Answer it<span className="sr-only">: {label}</span>
                  </button>
                )}
              </li>
            );
          }
          return (
            <li key={id} id={rowId(id)} className="scroll-mt-24">
              <details
                className="group/row"
                onToggle={(event) => {
                  if (event.currentTarget.open && !feedback[id]) void explain(id);
                  // Closing the answer says the steps are no longer wanted.
                  if (!event.currentTarget.open && isRequested(steps, session.id, item.ref)) setSteps(null);
                }}
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
                  {row}
                  <PiCaretDownBold aria-hidden size={18} className="shrink-0 text-slate-400 group-open/row:rotate-180 motion-safe:transition-transform" />
                </summary>
                <div className="px-4 pb-5 pt-2 sm:px-5">
                  <Question
                    practice={practice}
                    item={item}
                    question={question}
                    review
                    showSteps={isRequested(steps, session.id, item.ref)}
                    onStepsShown={stepsShown}
                  />
                </div>
              </details>
            </li>
          );
        })}
      </ol>
      {/* After a clean set the way out is the next step above, so it isn't said twice. */}
      {(r.missed.length > 0 || skipped) && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {back && (
            // Named, and for a set on one section it opens that section, not the top of the lesson.
            <Link href={back.href} className={secondary}>
              {back.label}
            </Link>
          )}
          <Link href={setup} className={quiet}>
            Choose another set
          </Link>
        </div>
      )}
      <p className="mt-6 text-sm text-slate-600">
        {!practice.saving && (!owner || behind) ? (
          "Your browser is blocking saved progress, so this set will go when you leave."
        ) : !owner ? (
          <GuestNote returnTo="/practice" />
        ) : behind ? (
          "Saved in this browser. We’ll add it to your account when you’re back online."
        ) : (
          "Saved to your account."
        )}
      </p>
    </>
  );
}
