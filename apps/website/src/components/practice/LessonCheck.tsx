"use client";

import {
  loadCheck,
  newSession,
  type PracticeSession,
  storeCheck,
} from "@/lib/course/practice/session";
import { useStudy } from "@/components/study/StudyAccount";
import type { PublicQuestion } from "@/lib/course/practice/types";
import { startHref } from "@/lib/course/practice/urls";
import { checkAnchor, checkPlace } from "@/lib/course/questions/placed";
import { SYNCED_EVENT } from "@/lib/study/device";
import { CHECK_PREFIX } from "@/lib/study/sync-types";
import { Check as CheckIcon, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Question, { primary, quiet, SimilarButton } from "./Question";
import { usePracticeSession } from "./usePracticeSession";

/**
 * One question inside a lesson, straight after the part it checks. It is part
 * of the page, so it can be read without scripts. `folded` keeps one in the
 * middle of a section to a single line until it's wanted.
 */
export default function LessonCheck(props: Props) {
  const { owner } = useStudy();
  return <Check key={owner ?? "guest"} {...props} />;
}

type Props = {
  course: string;
  question: PublicQuestion;
  sectionTitle: string;
  /** What it checks, in a few words. */
  title: string;
  folded?: boolean;
  /** Inside a part of the section, which has the heading above this one. */
  deep?: boolean;
  explicitEdition?: boolean;
};

function Check({
  course,
  question,
  sectionTitle,
  title,
  folded = false,
  deep = false,
  explicitEdition,
}: Props) {
  const { owner, ready } = useStudy();
  const place = checkPlace(course, question);
  const anchor = checkAnchor(question.id);
  const H = deep ? "h4" : "h3";
  const fold = useRef<HTMLDetailsElement>(null);
  const { id, revision, order } = question;
  const [first] = useState<PracticeSession>(() =>
    newSession(
      { id: "check", course, topics: [question.topicId], section: question.section, explicitEdition },
      [{ ref: { id, revision, order }, section: question.section, skill: question.skill, seen: "new" }],
      0,
    ),
  );
  // An answer to an older version of the question no longer means anything.
  const load = useCallback(() => {
    if (!ready) return null;
    const saved = loadCheck(owner, place);
    const asked = saved?.items[0].ref;
    return asked?.id === id && asked.revision === revision ? saved : null;
  }, [place, id, revision, owner, ready]);
  const practice = usePracticeSession(
    { load, save: (session) => storeCheck(owner, place, session), setId: () => CHECK_PREFIX + place },
    [question],
    first,
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  // An address that names this check opens it, so a link to it works after a reload and from another page.
  useEffect(() => {
    const arrive = () => {
      if (window.location.hash.slice(1) !== anchor || !fold.current) return;
      fold.current.open = true;
      fold.current.scrollIntoView({ block: "start" });
    };
    arrive();
    window.addEventListener("hashchange", arrive);
    return () => window.removeEventListener("hashchange", arrive);
  }, [anchor]);
  const started = useRef(false);

  const { adopt, open } = practice;
  useEffect(() => {
    const restore = () => {
      const saved = load();
      if (!saved) return;
      if (saved.index === 0) adopt(saved);
      else void open(saved);
    };
    restore();
    // Answered on another device. Once something is open here, the session follows by itself.
    const arrived = () => !started.current && restore();
    window.addEventListener(SYNCED_EVENT, arrived);
    return () => window.removeEventListener(SYNCED_EVENT, arrived);
  }, [adopt, open, load]);

  const session = practice.session!;
  useEffect(() => {
    started.current = session.startedAt > 0 || session.items.some((i) => i.attempt || i.draft);
  }, [session]);
  const item = session.items[session.index] ?? session.items[0];
  const current = practice.questions[item.ref.id];
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [item.ref.id]);

  if (item.withdrawn) {
    return (
      <p role="status" className="max-w-[42rem] rounded-2xl border border-slate-200 px-4 py-4 text-base">
        We took this question out because it had a mistake. It doesn’t count.
      </p>
    );
  }
  const extra = item.retryOf ? (item.seen === "new" ? "A similar question" : "Repeat question") : null;
  const answered = session.items[0].attempt;
  const body = (
    <>
      <H
        ref={heading}
        id={`${anchor}-heading`}
        tabIndex={-1}
        className={folded && !extra ? "sr-only" : "mb-3 scroll-mt-36 text-sm font-medium text-sky-700 focus:!outline-none"}
      >
        {extra ?? `Check yourself: ${title}`}
      </H>
      {current ? (
        <Question
          key={item.ref.id}
          practice={practice}
          item={item}
          question={current}
          inLesson
          after={(feedback) => (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {!feedback.correct && (
                <span onClickCapture={() => (moved.current = true)}>
                  <SimilarButton practice={practice} id={item.ref.id} feedback={feedback} className={primary} />
                </span>
              )}
              <Link
                href={startHref({ course, topics: [question.topicId], section: question.section, explicitEdition, from: "lesson" })}
                className={quiet}
              >
                Practise {sectionTitle.toLowerCase()}
              </Link>
            </div>
          )}
        />
      ) : practice.failed ? (
        <div role="alert">
          <p>Couldn’t load your last question.</p>
          <button type="button" className={quiet} onClick={() => void open(session)}>
            Try again
          </button>
        </div>
      ) : (
        <p role="status" className="text-slate-600">
          Loading your last question…
        </p>
      )}
      <noscript>
        <p className="mt-3 text-sm text-slate-600">Checking an answer needs JavaScript.</p>
      </noscript>
    </>
  );
  if (!folded) {
    return (
      <section id={anchor} aria-label={`Check yourself: ${title}`} className="max-w-[42rem] !scroll-mt-40 rounded-2xl border border-slate-200 p-4 sm:p-6">
        {body}
      </section>
    );
  }
  return (
    <details ref={fold} id={anchor} className="group/check max-w-[42rem] !scroll-mt-40 rounded-2xl border border-slate-200 open:pb-4 sm:open:pb-6">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 text-base hover:bg-sky-50 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 leading-snug text-slate-900">
          <span className="font-medium text-sky-700">Check yourself</span>
          <span className="block">{title}</span>
        </span>
        {answered && (
          <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-medium ${answered.correct ? "text-emerald-800" : "text-slate-600"}`}>
            {answered.correct && <CheckIcon aria-hidden size={16} />}
            {answered.correct ? "Right" : "Answered"}
          </span>
        )}
        <ChevronDown aria-hidden size={18} className="shrink-0 text-slate-500 group-open/check:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="px-4 pt-3 sm:px-6">{body}</div>
    </details>
  );
}
