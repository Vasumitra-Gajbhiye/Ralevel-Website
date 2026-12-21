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
import { SYNCED_EVENT } from "@/lib/study/device";
import { CHECK_PREFIX } from "@/lib/study/sync-types";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Question, { primary, quiet, SimilarButton } from "./Question";
import { usePracticeSession } from "./usePracticeSession";

/**
 * One question at the end of a lesson section. It is part of the page, so it
 * can be read without scripts.
 */
export default function LessonCheck(props: Props) {
  const { owner } = useStudy();
  return <Check key={owner ?? "guest"} {...props} />;
}

type Props = { course: string; question: PublicQuestion; sectionTitle: string; explicitEdition?: boolean };

function Check({
  course,
  question,
  sectionTitle,
  explicitEdition,
}: Props) {
  const { owner, ready } = useStudy();
  const place = `${course}/${question.topicId}#${question.section}`;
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
  return (
    <section aria-label={`Check yourself: ${sectionTitle}`} className="max-w-[42rem] rounded-2xl border border-slate-200 p-4 sm:p-6">
      <h3
        ref={heading}
        tabIndex={-1}
        className="mb-3 scroll-mt-36 text-sm font-medium text-sky-700 focus:!outline-none"
      >
        {!item.retryOf ? "Check yourself" : item.seen === "new" ? "A similar question" : "Repeat question"}
      </h3>
      {current ? (
        <Question
          key={item.ref.id}
          practice={practice}
          item={item}
          question={current}
          after={(feedback) => (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {!feedback.correct && (
                <span onClickCapture={() => (moved.current = true)}>
                  <SimilarButton practice={practice} id={item.ref.id} feedback={feedback} className={primary} />
                </span>
              )}
              <Link
                href={startHref({ course, topics: [question.topicId], section: question.section, explicitEdition })}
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
    </section>
  );
}
