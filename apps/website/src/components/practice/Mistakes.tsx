"use client";

import Picture from "@/components/course/figures/Picture";
import GuestNote from "@/components/study/GuestNote";
import { useStudy } from "@/components/study/StudyAccount";
import MotionChart from "@/components/course/lesson/MotionChart";
import VelocityTimeChart from "@/components/course/lesson/VelocityTimeChart";
import { describeMotion } from "@/lib/course/motion-graph";
import { dayWording, type AttemptKind } from "@/lib/course/practice/follow-up";
import {
  countOf,
  dueDayWording,
  missedWording,
  nextCheck,
  type NotebookAnswer,
  type NotebookItem,
} from "@/lib/course/practice/notebook-types";
import { reviewHref, setupHref } from "@/lib/course/practice/urls";
import { PiArrowRightBold, PiCaretDownBold, PiCheckBold, PiXBold } from "react-icons/pi";
import Link from "next/link";
import { type ReactNode, useId } from "react";
import Html from "./Html";
import { primary, quiet, secondary } from "./Question";
import { useNotebook } from "./useNotebook";

const KINDS: Record<AttemptKind, string | null> = {
  first: null,
  retry: "Extra question",
  repeat: "Repeat question",
  delayed: "Checked again",
};

const capital = (text: string) => text.replace(/^./, (c) => c.toUpperCase());

type Course = { course: string; explicitEdition: boolean };

/** Every idea this student has missed, with the ones ready to check first. */
export default function Mistakes({ course, explicitEdition }: Course) {
  const { owner, behind } = useStudy();
  const { notebook, failed, stale, reload } = useNotebook(course, { detail: true, explicitEdition });

  if (failed) {
    return (
      <Card>
        <p role="alert" className="text-lg font-semibold tracking-tight text-slate-900">
          Couldn’t load your mistakes
        </p>
        <p className="mt-1">Your answers are safe. Check your connection, then try again.</p>
        <button type="button" onClick={() => void reload()} className={`${primary} mt-4`}>
          Try again
        </button>
      </Card>
    );
  }
  if (!notebook) return <Loading />;

  const { items, today } = notebook;
  const due = items.filter((item) => item.status === "due");
  const open = items.filter((item) => item.status !== "cleared");
  const cleared = items.filter((item) => item.status === "cleared");
  const check = nextCheck(due, today);
  const later = items.find((item) => item.status === "later");
  const gap = items.find((item) => item.status === "gap");
  const topics = (list: NotebookItem[]) => [...new Set(list.map((item) => item.topicId))];
  const hrefFor = (list: NotebookItem[], early = false) =>
    reviewHref({ course, explicitEdition, topics: topics(list), review: list.map((item) => item.skill), early, from: "notebook" });
  /** A question answered before, on an idea with nothing new left. Labelled as a repeat when it opens. */
  const repeatHref = (item: NotebookItem) =>
    reviewHref({ course, explicitEdition, topics: [item.topicId], review: [item.skill], repeats: true, from: "notebook" });
  const practise = setupHref({ course, topics: [], explicitEdition });

  return (
    <>
      <Card>
        {check ? (
          <>
            <p className="text-lg font-semibold tracking-tight text-slate-900">{check.title}</p>
            <p className="mt-1">{check.why}</p>
            {check.scope && (
              <p className="mt-1">
                {check.scope}. {check.opens}
                {check.waiting > 0 && ` The other ${check.waiting} wait for your next sitting.`}
              </p>
            )}
            <Link href={hrefFor(check.batch)} prefetch={false} className={`${primary} mt-4`}>
              {check.action}
              <PiArrowRightBold aria-hidden size={17} />
            </Link>
            {check.scope && (
              <Link href={hrefFor([check.first])} prefetch={false} className={`${quiet} ml-5`}>
                Only this one
              </Link>
            )}
          </>
        ) : later ? (
          <>
            <p className="text-lg font-semibold tracking-tight text-slate-900">Nothing to check today</p>
            <p className="mt-1">
              {countOf(notebook, "later") === 1 ? "Your new question is" : "Your next questions are"} ready{" "}
              {dueDayWording(later.due, today)}. Leaving a day shows what you’ve remembered.
            </p>
          </>
        ) : gap ? (
          <>
            <p className="text-lg font-semibold tracking-tight text-slate-900">No new question on {gap.title} yet</p>
            <p className="mt-1">
              You’ve answered every question we have on {open.length === 1 ? "it" : "these ideas"}, so {open.length === 1 ? "it stays" : "they stay"} open until
              there’s a new one. Go over the worked steps. You can also repeat a question, which is practice and can’t clear the idea.
            </p>
            <Link href={gap.explain.href} className={`${primary} mt-4`}>
              Read “{gap.explain.title}”
              <PiArrowRightBold aria-hidden size={17} />
            </Link>
            <Link href={repeatHref(gap)} prefetch={false} className={`${quiet} ml-5`}>
              Repeat a question
            </Link>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold tracking-tight text-slate-900">
              {cleared.length ? "You’ve cleared everything" : "No mistakes to review"}
            </p>
            <p className="mt-1">
              {cleared.length
                ? "Anything you miss from now on will show up here."
                : "When you miss a question, the idea shows up here and comes back the next day."}
            </p>
            <Link href={practise} className={`${primary} mt-4`}>
              {cleared.length ? "Choose a topic" : "Start practising"}
              <PiArrowRightBold aria-hidden size={17} />
            </Link>
          </>
        )}
      </Card>
      {stale && (
        <p role="status" className="mt-3 text-sm text-slate-600">
          Couldn’t refresh this list, so it may be out of date.{" "}
          <button type="button" onClick={() => void reload()} className="min-h-11 font-medium text-sky-700 hover:underline">
            Try again
          </button>
        </p>
      )}

      {open.length > 0 && (
        <section aria-labelledby="open" className="mt-10">
          <h2 id="open" className="study-section">
            To check again
          </h2>
          <List>
            {open.map((item) => (
              <Idea
                key={item.skill}
                item={item}
                today={today}
                action={
                  item.status === "due" ? (
                    <Link href={hrefFor([item])} prefetch={false} className={secondary}>
                      Try a new question
                    </Link>
                  ) : item.status === "gap" ? (
                    <Link href={repeatHref(item)} prefetch={false} className={secondary}>
                      Repeat a question
                    </Link>
                  ) : (
                    item.status === "later" &&
                    item.more && (
                      <Link href={hrefFor([item], true)} prefetch={false} className={secondary}>
                        Try another now
                      </Link>
                    )
                  )
                }
              />
            ))}
          </List>
        </section>
      )}

      {cleared.length > 0 && (
        <details className="group/cleared mt-8">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 text-slate-900 hover:text-sky-700 [&::-webkit-details-marker]:hidden">
            <h2 className="study-section">
              Cleared <span className="font-normal text-slate-500">{cleared.length}</span>
            </h2>
            <PiCaretDownBold aria-hidden size={18} className="group-open/cleared:rotate-180 motion-safe:transition-transform" />
          </summary>
          <List>
            {cleared.map((item) => (
              <Idea key={item.skill} item={item} today={today} />
            ))}
          </List>
        </details>
      )}

      {items.length > 0 && (
        <p className="mt-6 text-sm text-slate-600">
          {!owner ? (
            <GuestNote returnTo="/practice/mistakes" />
          ) : behind ? (
            "Some answers are still only in this browser. We’ll save them to your account when you’re back online."
          ) : (
            "Saved to your account. Only you can see this."
          )}
        </p>
      )}
    </>
  );
}

const Card = ({ children }: { children: ReactNode }) => (
  <section aria-label="What to do next" className="mt-7 rounded-2xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100 p-5 leading-relaxed sm:p-6">
    {children}
  </section>
);

const List = ({ children }: { children: ReactNode }) => (
  <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">{children}</ul>
);

function When({ item, today }: { item: NotebookItem; today: string }) {
  const [text, tone] =
    item.status === "due"
      ? ["Ready", "bg-cyan-100 text-cyan-950"]
      : item.status === "later"
        ? [capital(dueDayWording(item.due, today)), "bg-slate-100 text-slate-700"]
        : item.status === "gap"
          ? ["No new question yet", "bg-slate-100 text-slate-700"]
          : [`Cleared ${dayWording(item.clearedOn!, today)}`, "bg-emerald-50 text-emerald-900"];
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{text}</span>;
}

/** One idea. The answers and other ways to work on it are a tap away. */
function Idea({ item, today, action }: { item: NotebookItem; today: string; action?: ReactNode }) {
  const { title, status, topicId, section, explain, answers = [] } = item;
  return (
    <li>
      <details className="group/idea">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3.5 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold tracking-tight text-slate-900">{capital(title)}</span>
              <When item={item} today={today} />
            </span>
            <span className="mt-1 block text-sm text-slate-600">
              {status === "cleared" ? `${topicId} ${section.title}` : missedWording(item, today)}
            </span>
          </span>
          <PiCaretDownBold aria-hidden size={18} className="shrink-0 text-slate-400 group-open/idea:rotate-180 motion-safe:transition-transform" />
        </summary>
        <div className="px-4 pb-5 pt-1 sm:px-5">
          {item.hinted && status !== "cleared" && (
            <p className="text-sm text-slate-600">You got the last one right with the hint, so there’s one more to get right without it.</p>
          )}
          {status === "gap" && (
            <p className="text-sm text-slate-600">
              You’ve answered every question we have on this, so it stays open until there’s a new one. A repeat is practice: it
              can’t clear the idea.
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
            {action}
            <Link href={explain.href} className={quiet}>
              Read “{explain.title}”
              <PiArrowRightBold aria-hidden size={16} />
            </Link>
          </div>
          {status === "later" && action && (
            <p className="mt-1 text-sm text-slate-600">Extra practice now won’t clear it. Your check is ready {dueDayWording(item.due, today)}.</p>
          )}
          {answers.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-semibold text-slate-900">Your answers</h3>
              <ol className="ph-no-capture mt-2 space-y-3">
                {answers.map((answer, index) => (
                  <Answered
                    key={`${answer.question} ${index}`}
                    answer={answer}
                    today={today}
                    linked={answer.explain.href === explain.href}
                  />
                ))}
              </ol>
            </>
          )}
        </div>
      </details>
    </li>
  );
}

/** `linked` when the idea already links to the same explanation. */
function Answered({ answer, today, linked }: { answer: NotebookAnswer; today: string; linked: boolean }) {
  const { correct, kind, hint, mine } = answer;
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const about = [capital(dayWording(answer.day, today)), KINDS[kind], hint && "With the hint"].filter(Boolean).join(" · ");
  return (
    <li className="rounded-xl border border-slate-200 p-4 text-base leading-relaxed">
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
        <span className="text-slate-600">{about}</span>
        <span className={`inline-flex items-center gap-1.5 font-medium ${correct ? "text-emerald-800" : "text-amber-900"}`}>
          {correct ? <PiCheckBold aria-hidden size={16} /> : <PiXBold aria-hidden size={16} />}
          {correct ? "Right" : "Not quite"}
        </span>
      </div>
      <Html html={answer.prompt} className="mt-2 text-slate-900" />
      {answer.picture && <Picture picture={answer.picture} />}
      {answer.graph && (
        <div className="mt-2 max-w-[360px]">
          <VelocityTimeChart
            id={id + "graph"}
            graph={answer.graph}
            show={null}
            label="Velocity–time graph"
            description={describeMotion(answer.graph)}
          />
          <p className="text-center text-xs text-slate-600">Time / s</p>
        </div>
      )}
      {answer.chart && (
        <div className="mt-2 max-w-[360px]">
          <MotionChart id={id + "chart"} chart={answer.chart} />
          <p className="text-center text-xs text-slate-600">Time / s</p>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold text-slate-900">My answer:</span>
        {"html" in mine && mine.picture && <Picture picture={mine.picture} />}
        {"html" in mine && mine.chart ? (
          <div className="mt-1 w-full max-w-[280px]">
            <MotionChart id={id + "mine"} chart={mine.chart} size="choice" decorative />
            <Html html={mine.html} className="sr-only" />
          </div>
        ) : "html" in mine ? <Html html={mine.html} /> : <span>{mine.text}</span>}
      </div>
      {!correct && (
        <>
          <Html html={answer.reply} className="mt-2" />
          {!linked && (
            <Link href={answer.explain.href} className={quiet}>
              Read “{answer.explain.title}”
              <PiArrowRightBold aria-hidden size={16} />
            </Link>
          )}
        </>
      )}
    </li>
  );
}

const Loading = () => (
  <div className="mt-7">
    <p role="status" className="sr-only">
      Loading your mistakes
    </p>
    <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
      <div className="h-36 rounded-2xl bg-slate-100" />
      <div className="h-6 w-40 rounded bg-slate-100" />
      <div className="h-20 rounded-2xl bg-slate-100" />
    </div>
  </div>
);
