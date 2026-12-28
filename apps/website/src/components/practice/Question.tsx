"use client";

import { Busy } from "@/components/ui/spinner";
import Picture from "@/components/course/figures/Picture";
import MotionChart, { ChartValues } from "@/components/course/lesson/MotionChart";
import MotionReadings from "@/components/course/lesson/MotionReadings";
import VelocityTimeChart from "@/components/course/lesson/VelocityTimeChart";
import { describeMotion } from "@/lib/course/motion-graph";
import { rememberReturn } from "@/lib/course/practice/return-to";
import type { PracticeSession, SessionItem } from "@/lib/course/practice/session";
import { track } from "@/lib/course/track";
import type { AnswerInput, Feedback, PublicQuestion } from "@/lib/course/practice/types";
import { unmarkable } from "@/lib/course/practice/unmarkable";
import { useStudy } from "@/components/study/StudyAccount";
import {
  PiArrowRightBold,
  PiCaretDownBold,
  PiCheckBold,
  PiLightbulb,
  PiXBold,
} from "react-icons/pi";
import Link from "next/link";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { ChoiceAnswer, NumberAnswer } from "./Answer";
import Html from "./Html";
import type { Practice } from "./usePracticeSession";

export const primary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 aria-disabled:opacity-60";
export const secondary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 aria-disabled:opacity-60";
export const quiet = "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-sky-700 hover:underline";

const FAILED = {
  check: "Couldn’t check your answer. It’s still here, so you can try again.",
  similar: "Couldn’t get another question. Try again.",
  questions: "Couldn’t load this. Try again.",
  limit: "Too many checks from your network. Your answer is still here. Try again in a few minutes.",
};

/** What a question needs from whoever is marking it: a practice set, a lesson or a staff preview. */
export type Marking = Pick<Practice, "feedback" | "invalid" | "failed" | "busy" | "elsewhere" | "draft" | "submit" | "explain"> & {
  hint: (id: string) => unknown;
  session: Pick<PracticeSession, "course" | "id"> | null;
};

/** One question, from the first look to the feedback. Shared by lessons, sets and results. */
export default function Question({
  practice,
  item,
  question,
  actions,
  after,
  review = false,
  inLesson = false,
  onLeave,
  showSteps = false,
  onStepsShown,
}: {
  practice: Marking;
  item: SessionItem;
  question: PublicQuestion;
  /** Beside “Check answer”. */
  actions?: ReactNode;
  /** What to do next, once there is feedback. */
  after?: (feedback: Feedback) => ReactNode;
  /** In results the answer is already marked, so nothing takes focus. */
  review?: boolean;
  /** Asked inside the notes, so its explanation is on the same page. */
  inLesson?: boolean;
  /** Runs before following a link out of a set. */
  onLeave?: (event: React.MouseEvent) => void;
  /** The student asked for this answer's worked steps by name, so they open as soon as they are here. */
  showSteps?: boolean;
  /** Told once the steps are open, with the box that holds them. */
  onStepsShown?: (steps: HTMLDetailsElement) => void;
}) {
  const uid = useId();
  const { owner } = useStudy();
  const { id } = item.ref;
  const { attempt } = item;
  const feedback = practice.feedback[id];
  const answer = attempt?.answer ?? item.draft ?? {};
  const locked = !!attempt;
  // While an answer is away being marked it can't change, and it looks that way.
  const held = practice.busy === "check" && !locked;
  const form = useRef<HTMLFormElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const verdict = useRef<HTMLDivElement>(null);
  const checking = useRef(false);
  const solution = useRef<HTMLDetailsElement>(null);
  const stepsShown = useRef(onStepsShown);
  useEffect(() => {
    stepsShown.current = onStepsShown;
  });
  // Asked for by name: the steps themselves open, not only the answer around them.
  useEffect(() => {
    const steps = solution.current;
    if (!showSteps || !feedback || !steps) return;
    steps.open = true;
    stepsShown.current?.(steps);
  }, [showSteps, feedback]);

  // Only after checking, so opening a page never moves focus.
  useEffect(() => {
    if (feedback && checking.current) {
      checking.current = false;
      result.current?.focus({ preventScroll: true });
      // The reason too, not only “Right” or “Not quite”.
      verdict.current?.scrollIntoView({ block: "nearest" });
    }
  }, [feedback]);

  const { invalid } = practice;
  useEffect(() => {
    if (!invalid || review) return;
    const target = invalid.field === "text" ? "input[type=text]" : "input[type=radio]";
    form.current?.querySelector<HTMLElement>(target)?.focus();
  }, [invalid, review]);

  const props = {
    answer,
    locked,
    held,
    feedback,
    invalid,
    labelledBy: `${uid}-prompt`,
    errorId: `${uid}-error`,
    onChange: (next: AnswerInput) => practice.draft(id, next),
  };

  const opened = (part: "solution" | "explanation") =>
    attempt && track("practice_feedback_opened", { course: practice.session?.course, id: attempt.submission, part });

  return (
    // What a student chooses or types is never recorded by analytics.
    <div className="ph-no-capture">
      <form
        ref={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (locked) return;
          checking.current = !unmarkable(question, answer);
          void practice.submit(id, answer);
        }}
      >
        <div id={`${uid}-prompt`} className="text-[17px] leading-[1.7] text-slate-900">
          <Html html={question.prompt} />
        </div>
        {question.picture && <Picture picture={question.picture} />}
        {question.graph && (
          <figure className="mt-4 max-w-[480px]">
            <VelocityTimeChart
              id={uid.replace(/[^a-zA-Z0-9]/g, "") + "graph"}
              graph={question.graph}
              show={feedback?.reveal ?? null}
              label="Velocity–time graph"
              description={describeMotion(question.graph)}
            />
            <figcaption className="text-center text-sm text-slate-600">Time / s</figcaption>
            <MotionReadings graph={question.graph} />
          </figure>
        )}
        {question.chart && (
          <figure className="mt-4 max-w-[480px]">
            <MotionChart id={`${uid.replace(/[^a-zA-Z0-9]/g, "")}chart`} chart={question.chart} show={feedback?.reveal ?? null} />
            <figcaption className="text-center text-sm text-slate-600">Time / s</figcaption>
            <ChartValues charts={[question.chart]} />
          </figure>
        )}
        <div
          aria-busy={held}
          className={"mt-5 " + (held ? "pointer-events-none opacity-60 motion-safe:transition-opacity motion-safe:delay-200" : "")}
        >
          {question.format === "choice" ? (
            <ChoiceAnswer {...props} question={question} />
          ) : (
            <NumberAnswer {...props} question={question} />
          )}
        </div>

        {invalid && !locked && (
          <p id={`${uid}-error`} role="alert" className="mt-3 text-sm font-medium text-amber-900">
            {invalid.message}
          </p>
        )}
        {(item.hint || attempt?.hint) && !feedback && (
          <div className="mt-4 flex gap-2.5 rounded-xl bg-sky-50 px-4 py-3 text-base leading-relaxed text-slate-700">
            <PiLightbulb aria-hidden size={18} className="mt-1 shrink-0 text-sky-700" />
            <div role="status" className="min-w-0">
              <span className="sr-only">Hint. </span>
              <Html html={question.hint} />
            </div>
          </div>
        )}
        {practice.failed && !review && (
          <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
            {FAILED[practice.failed]}
          </p>
        )}
        {!locked && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button className={primary} aria-disabled={practice.busy === "check"}>
              {practice.busy === "check" ? <Busy>Checking…</Busy> : practice.failed === "check" ? "Try again" : "Check answer"}
            </button>
            {!item.hint && (
              <button type="button" className={quiet} onClick={() => practice.hint(id)}>
                Show a hint
              </button>
            )}
            {actions}
          </div>
        )}
        {!locked && item.review && !item.hint && (
          // Said before the hint is opened, so its cost is a choice and never a surprise on the results page.
          <p className="mt-2 text-sm text-slate-600">
            A hint is fine to use. A right answer without it is what clears this idea, so with the hint open it stays on your list for another day.
          </p>
        )}
      </form>

      {locked && !feedback && (
        <div className="mt-5">
          <p className="text-slate-700">
            {attempt.correct ? "You got this right." : "You didn’t get this right first time."}
          </p>
          {showSteps && (
            <p role={practice.failed ? "alert" : "status"} className="mt-1 text-sm text-slate-700">
              {practice.failed ? "Couldn’t load the worked solution. Your answer is still here." : "Getting the worked solution…"}
            </p>
          )}
          <button type="button" className={quiet} onClick={() => void practice.explain(id)}>
            {showSteps && practice.failed ? "Try again" : "Show feedback"}
          </button>
        </div>
      )}

      {feedback && (
        <div className="mt-6">
          {practice.elsewhere[id] && (
            <p role="status" className="mb-3 text-sm text-slate-600">
              You’d already answered this on another device, so that answer is the one that counts.
            </p>
          )}
          <div
            ref={verdict}
            className={
              "scroll-mb-4 scroll-mt-32 rounded-2xl px-4 py-4 sm:px-5 " + (feedback.correct ? "bg-emerald-50" : "bg-amber-50")
            }
          >
            <h3
              ref={result}
              tabIndex={-1}
              className="flex items-center gap-2 text-lg font-semibold text-slate-900 focus:!outline-none"
            >
              {feedback.correct ? (
                <PiCheckBold aria-hidden size={20} className="shrink-0 text-emerald-700" />
              ) : (
                <PiXBold aria-hidden size={20} className="shrink-0 text-amber-700" />
              )}
              {feedback.correct ? "Right" : "Not quite"}
            </h3>
            <Html html={feedback.reply} className="mt-1.5 text-base leading-relaxed text-slate-700" />
            {!feedback.correct && !feedback.answerChoice && (
              <div className="mt-3 flex flex-wrap items-baseline gap-x-2 text-base text-slate-900">
                <span className="font-semibold">Answer:</span>
                <Html html={feedback.answer} />
              </div>
            )}
            {item.review && feedback.correct && attempt?.hint && (
              <p className="mt-3 text-base text-slate-700">
                You had the hint open, so this idea stays on your list. A new question on another day, right without the hint, clears it.
              </p>
            )}
            {!review && !feedback.correct && feedback.later && (
              <p className="mt-3 text-base text-slate-700">We’ll ask you a new question on this tomorrow{owner ? "" : ", in this browser"}.</p>
            )}
            <Link
              href={feedback.explain.href}
              onClick={(event) => {
                opened("explanation");
                onLeave?.(event);
                // From a set, so the notes can offer the way back to this question. A lesson's own check is already in the notes.
                const set = practice.session?.id;
                if (!event.defaultPrevented && set && !inLesson) rememberReturn(owner, { session: set, question: id, href: feedback.explain.href }, Date.now());
              }}
              className={`${quiet} mt-1`}
            >
              Read “{feedback.explain.title}”
              <PiArrowRightBold aria-hidden size={16} />
            </Link>
          </div>
          <details
            ref={solution}
            className="group/solution mt-2 scroll-mt-24"
            onToggle={(event) => event.currentTarget.open && opened("solution")}
          >
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
              Worked solution
              <PiCaretDownBold aria-hidden size={17} className="group-open/solution:rotate-180 motion-safe:transition-transform" />
            </summary>
            <ol className="space-y-4 pb-2 pt-2 text-base leading-relaxed text-slate-700">
              {feedback.solution.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span
                    aria-hidden
                    className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-semibold tabular-nums text-cyan-900"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="mb-1 font-semibold text-slate-900">{step.title}</p>
                    <Html html={step.html} />
                  </div>
                </li>
              ))}
            </ol>
          </details>
          {after && <div className="mt-4">{after(feedback)}</div>}
        </div>
      )}
    </div>
  );
}

/** Offers another question on the same idea, and never hides that it’s been seen. */
export function SimilarButton({ practice, id, feedback, className }: { practice: Practice; id: string; feedback: Feedback; className: string }) {
  if (!feedback.similar) {
    return (
      <p className="text-sm text-slate-600">
        There’s no other question on {feedback.skill.title} to add right now. The worked solution shows each step.
      </p>
    );
  }
  return (
    <button
      type="button"
      className={className}
      aria-disabled={practice.busy === "similar"}
      onClick={() => void practice.similar(id)}
    >
      {practice.busy === "similar"
        ? <Busy>Finding one…</Busy>
        : feedback.similar === "new"
          ? "Try a similar question"
          : "Try one you’ve seen before"}
    </button>
  );
}
