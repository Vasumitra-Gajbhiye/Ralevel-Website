"use client";

import ReportIssue from "@/components/course/ReportIssue";
import ActiveTime from "@/components/study/ActiveTime";
import { useStudy } from "@/components/study/StudyAccount";
import {
  finished,
  goNext,
  goTo,
  loadSeen,
  loadSession,
  newSession,
  setItems,
  skip,
  storeSession,
  toggleFlag,
} from "@/lib/course/practice/session";
import type { SetResponse } from "@/lib/course/practice/types";
import { MISTAKES_HREF, type Origin, sessionHref, startHref } from "@/lib/course/practice/urls";
import { track } from "@/lib/course/track";
import { waiting } from "@/lib/study/outbox";
import { PiArrowLeftBold, PiFlag, PiFlagFill } from "react-icons/pi";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import PracticeResults from "./PracticeResults";
import Question, { primary, quiet, secondary, SimilarButton } from "./Question";
import SmallerStep, { offersSmaller } from "./SmallerStep";
import { clearReturn, lessonReturn, rememberReturn } from "@/lib/course/practice/return-to";
import { post, usePracticeSession, uuid } from "./usePracticeSession";

export type Start = {
  /** Course key with exam years. */
  course: string;
  topics: string[];
  section?: string;
  count: number;
  repeats?: boolean;
  /** Missed ideas to check again. */
  review?: string[];
  early?: boolean;
  /** Where the set was started from. Only counted. */
  origin?: Origin;
  explicitEdition?: boolean;
};

type Problem =
  | { kind: "failed" }
  /** The set was made on another device, or cleared. */
  | { kind: "missing" }
  /** Every question that fits has been answered before. */
  | { kind: "all-seen"; lessons: SetResponse["lessons"] }
  /** There is no new question left on a missed idea. */
  | { kind: "gap"; gaps: NonNullable<SetResponse["gaps"]> }
  /** There are no questions here yet. */
  | { kind: "none"; lessons: SetResponse["lessons"] };

const LEAVE = "Your browser isn’t saving this set, so leaving will lose your answers. Leave anyway?";

/** Waits until it's known whose sets to open, and starts again if that changes. */
export default function PracticeSession({ start }: { start: Start | null }) {
  const { owner, ready } = useStudy();
  return ready ? <Session key={owner ?? "guest"} start={start} /> : <Loading />;
}

function Session({ start }: { start: Start | null }) {
  const { owner, synced, sync } = useStudy();
  const wanted = useSearchParams().get("id");
  const practice = usePracticeSession({
    load: (id) => loadSession(owner, id),
    save: (session, created) => storeSession(owner, session, created),
    setId: (session) => session.id,
  });
  const { session, begin, open, update, explain } = practice;
  const [problem, setProblem] = useState<Problem | null>(null);
  const [empty, setEmpty] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const started = useRef(false);

  const make = useCallback(
    async (request: Start & { like?: string[] }, replace: boolean) => {
      setProblem(null);
      setEmpty(false);
      try {
        const { origin, ...asked } = request;
        const response = await post<SetResponse>("set", { ...asked, account: owner ?? undefined, seen: loadSeen(owner).slice(-400) });
        if (!response.items.length) {
          if (request.like) return setEmpty(true);
          if (response.gaps?.length) return setProblem({ kind: "gap", gaps: response.gaps });
          return setProblem({ kind: response.available ? "all-seen" : "none", lessons: response.lessons });
        }
        const { course, topics, section, explicitEdition } = request;
        const next = newSession({ id: uuid(), course, topics, section, explicitEdition }, response.items, Date.now());
        begin(next, response);
        const source = request.review ? "review" : "topic";
        track("practice_set_started", {
          course,
          id: next.id,
          source,
          questions: next.items.length,
          origin: origin ?? "other",
          ...(topics.length === 1 && { topic: topics[0] }),
          ...(request.early && { early: true }),
          ...(response.items.some((i) => i.seen === "repeat") && { repeats: true }),
        });
        // A repeat is practice, not a check.
        if (request.review && !request.early && !request.repeats) track("review_check_opened", { course, id: next.id, ideas: next.items.length });
        // A refresh opens this set again instead of starting another.
        window.history[replace ? "replaceState" : "pushState"](null, "", sessionHref(next.id));
        moved.current = !replace;
      } catch {
        if (request.like) setEmpty(true);
        else setProblem({ kind: "failed" });
      }
    },
    [begin, owner],
  );

  // Back in a set, by any route: the way back the notes were holding has been used, or is out of date.
  useEffect(() => {
    if (session) clearReturn(owner);
  }, [session?.id, owner]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (wanted) {
      if (session?.id === wanted) return;
      const saved = loadSession(owner, wanted);
      // It may have been started on another of the student's devices.
      if (!saved && !synced) return;
      setProblem(saved ? null : { kind: "missing" });
      if (saved) void open(saved);
      return;
    }
    if (!start) return setProblem({ kind: "missing" });
    if (started.current) return;
    started.current = true;
    void make(start, true);
  }, [wanted, session?.id, open, make, start, owner, synced]);

  const complete = !!session && finished(session);
  const completed = complete ? session : null;
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!completed || done.current === completed.id) return;
    done.current = completed.id;
    // Straight away, so tomorrow's checks are ready wherever the student goes next.
    // An answer that is only being saved now can still change what comes back.
    void sync(!!owner && waiting(owner).length > 0);
    const answered = completed.items.filter((i) => i.attempt).length;
    const source = completed.items.some((i) => i.review) ? "review" : "topic";
    const own = completed.items.filter((i) => !i.retryOf);
    if (answered) {
      track("practice_set_completed", {
        course: completed.course,
        id: completed.id,
        source,
        answered,
        questions: own.length,
        skipped: own.filter((i) => !i.attempt && !i.withdrawn).length,
        withdrawn: own.filter((i) => i.withdrawn).length,
      });
    }
  }, [completed, sync, owner]);

  const item = session?.items[session.index];
  const question = item && practice.questions[item.ref.id];
  const id = item?.ref.id;
  // After a refresh, an answer already marked shows its feedback again.
  const unexplained = !!item?.attempt && !!question && !practice.feedback[id!];
  useEffect(() => {
    if (unexplained && id && !practice.busy) void explain(id);
    // `busy` only guards the first run. A failure waits for the student.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unexplained, id, explain]);

  // A withdrawn question never holds a student up.
  const withdrawn = !!item?.withdrawn;
  useEffect(() => {
    if (withdrawn) update(goNext);
  }, [withdrawn, update]);

  const position = session?.index;
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [position, session?.id]);

  const unsaved = !practice.saving && !!session?.items.some((i) => i.attempt);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const onLeave = (event: React.MouseEvent) => {
    if (unsaved && !window.confirm(LEAVE)) event.preventDefault();
  };

  function move(change: Parameters<typeof update>[0]) {
    moved.current = true;
    practice.clear();
    update(change);
  }

  if (problem) return <ProblemPage problem={problem} signedIn={!!owner} start={start} retry={() => start && void make(start, true)} repeat={() => start && void make({ ...start, repeats: true }, true)} />;
  if (!session || (!question && !finished(session) && !practice.failed)) return <Loading />;

  const lesson = practice.lessons[0];
  if (finished(session)) {
    return (
      <Shell>
        <PracticeResults
          headingRef={heading}
          practice={practice}
          session={session}
          lesson={lesson}
          empty={empty}
          onOpen={(itemId) => move((s) => goTo(s, itemId))}
          onMore={(like) => {
            const { course, topics, explicitEdition } = session;
            void make({ course, topics, explicitEdition, count: Math.min(5, like.length), like, origin: "results" }, false);
          }}
        />
      </Shell>
    );
  }
  if (!question || !item) {
    return (
      <Notice title="Couldn’t load this set">
        <p>Your answers are still saved.</p>
        <button type="button" className={`${primary} mt-5`} onClick={() => void open(session)}>
          Try again
        </button>
      </Notice>
    );
  }

  const own = setItems(session);
  const number = own.indexOf(item) + 1;
  const reviewing = !!item.review;
  const last = session.items.slice(session.index + 1).every((i) => i.attempt || i.withdrawn || i.skipped);
  const removed = session.items.filter((i) => i.withdrawn).length;
  return (
    <Shell>
      <ActiveTime place="practice" course={session.course} topic={session.topics.length === 1 ? session.topics[0] : undefined} />
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Link
          href={reviewing ? MISTAKES_HREF : lesson ? `${lesson.href}#${item.section}` : "/practice"}
          onClick={(event) => {
            onLeave(event);
            // Leaving to read: the notes offer the way back to this question.
            if (!event.defaultPrevented && !reviewing && lesson) {
              rememberReturn(owner, { session: session.id, question: item.ref.id, href: `${lesson.href}#${item.section}` }, Date.now());
            }
          }}
          className={`${quiet} min-w-0`}
        >
          <PiArrowLeftBold aria-hidden size={16} className="shrink-0" />
          <span className="truncate">{reviewing ? "Review mistakes" : lesson ? `${lesson.topicId} ${lesson.title}` : "Practice"}</span>
        </Link>
        <button
          type="button"
          aria-pressed={!!item.flagged}
          title={item.flagged ? "Remove the flag" : "Find this again in your results"}
          onClick={() => update((s) => toggleFlag(s, item.ref.id))}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-slate-600 hover:text-sky-700 aria-pressed:text-sky-700"
        >
          {item.flagged ? <PiFlagFill aria-hidden size={16} /> : <PiFlag aria-hidden size={16} />}
          {item.flagged ? "Flagged" : "Flag"}
        </button>
      </div>

      <div aria-hidden className="mt-3 flex gap-1.5">
        {own.map((i) => (
          <span
            key={i.ref.id}
            className={
              "h-1.5 flex-1 rounded-full " +
              (i.ref.id === (item.retryOf ?? item.ref.id) ? "bg-sky-700" : i.attempt ? "bg-cyan-400" : "bg-slate-200")
            }
          />
        ))}
      </div>
      <h1 ref={heading} tabIndex={-1} className="mt-5 text-lg font-semibold tracking-tight text-slate-900 focus:!outline-none">
        {item.retryOf ? "Extra question" : own.length === 1 && reviewing ? "Try this again" : `Question ${number} of ${own.length}`}
        <span className="ml-2 text-base font-normal text-slate-600">
          {practice.lessons.find((l) => l.topicId === question.topicId)?.sections[question.section]}
        </span>
      </h1>
      {item.seen === "repeat" && (
        <p className="mt-1 text-sm text-slate-600">
          Repeat question. You’ve answered it before, so it won’t change your first-try score or clear the idea.
        </p>
      )}
      {removed > 0 && (
        <p role="status" className="mt-1 text-sm text-slate-600">
          We took out {removed === 1 ? "a question that had a mistake. It doesn’t" : `${removed} questions that had mistakes. They don’t`} count.
        </p>
      )}
      {!practice.saving && (
        <p role="status" className="mt-1 text-sm text-slate-600">
          Your browser is blocking saved progress, so a refresh would start again.
        </p>
      )}

      <div className="mt-4">
        <Question
          key={item.ref.id}
          practice={practice}
          item={item}
          question={question}
          onLeave={onLeave}
          actions={
            <button type="button" className={quiet} onClick={() => move(skip)}>
              Skip
            </button>
          }
          after={(feedback) => (
            <>
              {offersSmaller(session, item, feedback) && <SmallerStep step={feedback.smaller!} />}
              <div className="flex flex-wrap items-center gap-3">
                {!feedback.correct && (
                  <span onClickCapture={() => (moved.current = true)}>
                    <SimilarButton practice={practice} id={item.ref.id} feedback={feedback} className={primary} />
                  </span>
                )}
                <button
                  type="button"
                  className={feedback.correct || !feedback.similar ? primary : secondary}
                  onClick={() => move(goNext)}
                >
                  {last ? "See results" : "Next question"}
                </button>
              </div>
            </>
          )}
        />
      </div>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 border-t border-slate-100 pt-3">
        <p className="text-sm text-slate-600">
          {!question.approved && "Draft question. Not yet checked by a Physics reviewer."}
        </p>
        <ReportIssue
          key={item.ref.id}
          course={session.course}
          topicId={question.topicId}
          section={question.section}
          sectionTitle=""
          question={question.id}
          revision={question.revision}
          view="full"
        />
      </div>
    </Shell>
  );
}

const Shell = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto w-full max-w-[46rem] px-5 pb-20 pt-6 text-slate-700 sm:px-6 sm:pt-8">{children}</div>
);

const Notice = ({ title, children }: { title: string; children: ReactNode }) => (
  <Shell>
    <h1 className="study-title">{title}</h1>
    <div className="mt-3 leading-relaxed">{children}</div>
  </Shell>
);

const Loading = () => (
  <Shell>
    <p role="status" className="sr-only">
      Getting your questions
    </p>
    <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
      <div className="h-5 w-40 rounded bg-slate-100" />
      <div className="h-1.5 rounded-full bg-slate-100" />
      <div className="h-6 w-48 rounded bg-slate-100" />
      <div className="h-16 rounded-xl bg-slate-100" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-[52px] rounded-xl bg-slate-100" />
      ))}
    </div>
  </Shell>
);

function ProblemPage({ problem, signedIn, start, retry, repeat }: { problem: Problem; signedIn: boolean; start: Start | null; retry: () => void; repeat: () => void }) {
  if (problem.kind === "failed") {
    return (
      <Notice title="Couldn’t get your questions">
        <p>Check your connection, then try again.</p>
        <button type="button" className={`${primary} mt-5`} onClick={retry}>
          Try again
        </button>
      </Notice>
    );
  }
  if (problem.kind === "gap") {
    return (
      <Notice title="No new question on this yet">
        <p>
          You’ve answered every question we have on {problem.gaps.length === 1 ? problem.gaps[0].title : "these ideas"}. We’ll
          bring this back when there’s a new one, and it stays on your list until then. Go over how it works first.
        </p>
        <ul className="mt-4 space-y-1">
          {problem.gaps.map(({ skill, explain }) => (
            <li key={skill}>
              <Link href={explain.href} className={quiet}>
                Read “{explain.title}”
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href={MISTAKES_HREF} className={primary}>
            Back to your mistakes
          </Link>
          {start && !start.repeats && (
            <button type="button" className={quiet} onClick={repeat}>
              Repeat a question
            </button>
          )}
        </div>
        <p className="mt-3 text-sm text-slate-600">A repeat is practice. It can’t clear the idea, because you’ve seen the answer.</p>
      </Notice>
    );
  }
  if (problem.kind === "missing") {
    return (
      <Notice title="We can’t find this set">
        <p>
          {signedIn
            ? "It may have been started before you signed in, or by someone else."
            : "Without an account, sets stay in the browser where you started them. If you started it while signed in, sign in to open it."}
        </p>
        <Link href="/practice" className={`${primary} mt-5`}>
          Choose a topic
        </Link>
      </Notice>
    );
  }
  const [lesson] = problem.lessons;
  const topic = problem.lessons.length === 1 ? `${lesson.topicId} ${lesson.title}` : "these topics";
  const section = start?.section && lesson?.sections[start.section];
  if (problem.kind === "all-seen") {
    return (
      <Notice title="You’ve answered every question here">
        <p>
          There’s nothing new on {section ? section.toLowerCase() : topic} yet. You can go through the same questions again.
          They won’t count as first tries.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" className={primary} onClick={repeat}>
            Repeat questions
          </button>
          {section && start && (
            <Link href={startHref({ ...start, section: undefined })} className={quiet} prefetch={false}>
              Practise all of {topic}
            </Link>
          )}
          {lesson && (
            <Link href={lessonReturn(lesson, start?.section).href} className={quiet}>
              {lessonReturn(lesson, start?.section).label}
            </Link>
          )}
        </div>
      </Notice>
    );
  }
  return (
    <Notice title={`No questions on ${topic} yet`}>
      <p>We only show questions written for a topic, so there’s nothing to practise here for now.</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        {lesson && (
          <Link href={lesson.href} className={primary}>
            Read the lesson
          </Link>
        )}
        <Link href="/practice" className={quiet}>
          Choose another topic
        </Link>
      </div>
    </Notice>
  );
}
