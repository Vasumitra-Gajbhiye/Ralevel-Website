"use client";

import { DEFAULT_SIZE, SET_SIZES } from "@/lib/course/practice/pick";
import { loadSeen, loadSessions, type PracticeSession, setItems, unfinished } from "@/lib/course/practice/session";
import type { QuestionSummary } from "@/lib/course/practice/types";
import { sessionHref, startHref } from "@/lib/course/practice/urls";
import GuestNote from "@/components/study/GuestNote";
import KeepGuestWork from "@/components/study/KeepGuestWork";
import { useStudy } from "@/components/study/StudyAccount";
import { SYNCED_EVENT } from "@/lib/study/device";
import { PiArrowRightBold, PiCaretDownBold } from "react-icons/pi";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import MistakesLink from "./MistakesLink";
import { placeIn } from "./PracticeLink";
import { primary, secondary } from "./Question";

export type SetupCourse = {
  /** Course key with exam years. */
  key: string;
  title: string;
  detail: string;
  explicitEdition: boolean;
  /** Only topics with questions. */
  topics: { id: string; title: string; sections: { id: string; title: string }[]; questions: QuestionSummary[] }[];
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const FORMATS = { choice: "multiple choice", number: "short calculations" };

function Chip({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label
      className={
        "flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 text-sm font-medium focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2 " +
        (checked ? "border-sky-700 bg-sky-50 text-sky-900" : "border-slate-200 text-slate-700 hover:border-sky-300")
      }
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

/** Choose topics and start. Everything else has a sensible default. */
export default function PracticeSetup({
  course,
  missing,
  initial,
}: {
  course: SetupCourse;
  /** Topics asked for that have no questions. */
  missing: { id: string; title: string; href: string | null }[];
  initial: string[];
}) {
  const known = initial.filter((id) => course.topics.some((topic) => topic.id === id));
  // With one topic there is nothing to choose.
  const [topics, setTopics] = useState(known.length ? known : course.topics.length === 1 ? [course.topics[0].id] : []);
  const [section, setSection] = useState<string>();
  const [size, setSize] = useState<number>(DEFAULT_SIZE);
  const [device, setDevice] = useState<{ seen: string[]; resume: PracticeSession | null }>({ seen: [], resume: null });
  const { owner, ready } = useStudy();
  useEffect(() => {
    if (!ready) return;
    const read = () => setDevice({ seen: loadSeen(owner), resume: unfinished(loadSessions(owner), course.key) });
    read();
    window.addEventListener(SYNCED_EVENT, read);
    return () => window.removeEventListener(SYNCED_EVENT, read);
  }, [course.key, owner, ready]);

  const chosen = course.topics.filter((topic) => topics.includes(topic.id));
  const single = chosen.length === 1 ? chosen[0] : null;
  const pool = chosen.flatMap((topic) => topic.questions).filter((q) => !section || q.section === section);
  const fresh = pool.filter((q) => !device.seen.includes(q.id)).length;
  const count = Math.min(size, fresh || pool.length);
  const formats = [...new Set(pool.map((q) => FORMATS[q.format]))];
  const { resume } = device;
  const answered = resume ? setItems(resume).filter((i) => i.attempt).length : 0;

  return (
    <>
      {missing.map(({ id, title, href }) => (
        <p key={id} role="status" className="mt-6 rounded-2xl bg-sky-50 px-4 py-3.5 text-slate-800">
          We don’t have questions on {id} {title} yet.{" "}
          {href && (
            <Link href={href} className="font-medium text-sky-800 underline underline-offset-4">
              Read the lesson
            </Link>
          )}
        </p>
      ))}

      <KeepGuestWork className="mt-6" />

      {resume && (
        <section
          aria-label="Continue"
          className="mt-7 flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <p className="text-sm font-medium text-sky-800">Continue</p>
            <p className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
              {resume.topics.length === 1
                ? `${resume.topics[0]} ${course.topics.find((t) => t.id === resume.topics[0])?.title ?? ""}`
                : plural(resume.topics.length, "topic")}
            </p>
            <p className="text-sm text-slate-600">
              On {placeIn(resume)}, {answered} answered
            </p>
          </div>
          <Link href={sessionHref(resume.id)} prefetch={false} className={primary}>
            Resume
            <PiArrowRightBold aria-hidden size={17} />
          </Link>
        </section>
      )}

      <MistakesLink course={course.key} className="mt-6" />

      <section aria-labelledby="course" className="mt-8 rounded-2xl border border-slate-200 p-5 sm:p-6">
        <h2 id="course" className="study-section">
          {course.title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{course.detail}</p>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-slate-900">Topics with questions</legend>
          <div className="mt-2 space-y-2">
            {course.topics.map((topic) => {
              const checked = topics.includes(topic.id);
              return (
                <label
                  key={topic.id}
                  className={
                    "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2 " +
                    (checked ? "border-sky-700 bg-sky-50" : "border-slate-200 hover:border-sky-300")
                  }
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setTopics(checked ? topics.filter((t) => t !== topic.id) : [...topics, topic.id]);
                      setSection(undefined);
                    }}
                    className="size-[18px] shrink-0 accent-sky-700 focus-visible:!outline-none"
                  />
                  <span className="min-w-0 flex-1 font-medium text-slate-900">
                    <span className="mr-2 tabular-nums text-sky-700">{topic.id}</span>
                    {topic.title}
                  </span>
                  <span className="shrink-0 text-sm text-slate-600">{plural(topic.questions.length, "question")}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <details className="group/options mt-3">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
            More options
            <PiCaretDownBold aria-hidden size={16} className="group-open/options:rotate-180 motion-safe:transition-transform" />
          </summary>
          <div className="space-y-5 pb-2 pt-2">
            {single && single.sections.length > 1 && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-900">Focus on</legend>
                <div className="flex flex-wrap gap-2">
                  <Chip name="section" checked={!section} onChange={() => setSection(undefined)}>
                    The whole topic
                  </Chip>
                  {single.sections
                    .filter(({ id }) => single.questions.some((q) => q.section === id))
                    .map(({ id, title }) => (
                      <Chip key={id} name="section" checked={section === id} onChange={() => setSection(id)}>
                        {title}
                      </Chip>
                    ))}
                </div>
              </fieldset>
            )}
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-900">Length</legend>
              <div className="flex flex-wrap gap-2">
                {SET_SIZES.map((n) => (
                  <Chip key={n} name="size" checked={size === n} onChange={() => setSize(n)}>
                    {plural(n, "question")}
                  </Chip>
                ))}
              </div>
            </fieldset>
          </div>
        </details>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-slate-100 pt-5">
          {pool.length ? (
            <>
              <Link
                href={startHref({
                  course: course.key,
                  topics: chosen.map((t) => t.id),
                  section,
                  count: size === DEFAULT_SIZE ? undefined : size,
                  repeats: !fresh,
                  explicitEdition: course.explicitEdition,
                  from: "setup",
                })}
                prefetch={false}
                className={resume ? secondary : primary}
              >
                {fresh ? `Start ${plural(count, "question")}` : `Repeat ${plural(count, "question")}`}
                <PiArrowRightBold aria-hidden size={17} />
              </Link>
              <p aria-live="polite" className="text-sm text-slate-600">
                {fresh
                  ? `${fresh === pool.length ? "" : `${fresh} new to you. `}${formats.join(" and ").replace(/^./, (c) => c.toUpperCase())}.`
                  : "You’ve answered all of these before."}
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-600">Choose at least one topic to start.</p>
          )}
        </div>
      </section>
      <p className="mt-3 text-sm text-slate-600">
        More topics will appear here as their questions are written.{" "}
        {owner ? "Your sets are saved to your account." : <GuestNote returnTo="/practice" />}
      </p>
    </>
  );
}
