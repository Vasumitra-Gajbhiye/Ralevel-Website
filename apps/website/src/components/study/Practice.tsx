"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  PiArrowCounterClockwiseBold,
  PiArrowRightBold,
  PiCheckBold,
  PiXBold,
} from "react-icons/pi";
import { sets, missedQuestions, type Question } from "@/lib/quick-practice";
import { SubjectIcon } from "./SubjectGrid";

const action =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 text-sm font-medium text-white transition hover:bg-sky-800 disabled:opacity-50";
const secondary =
  "min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium hover:bg-sky-50";

function Round({
  subject,
  written,
  onExit,
}: {
  subject: string;
  written: boolean;
  onExit: () => void;
}) {
  const [questions, setQuestions] = useState(sets[subject]);
  const [results, setResults] = useState<boolean[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState(false);
  const q = questions[results.length];
  const missed = missedQuestions(questions, results);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [q]);
  function next(correct: boolean) {
    setResults([...results, correct]);
    setChoice(null);
    setRevealed(false);
    setText("");
  }
  function restart(items: Question[]) {
    setResults([]);
    setQuestions(items);
  }
  if (!q)
    return (
      <section
        aria-live="polite"
        className="mt-8 space-y-5 rounded-2xl border border-slate-200 p-6"
      >
        <h2
          ref={heading}
          tabIndex={-1}
          className="study-section scroll-mt-28 focus:!outline-none"
        >
          {subject} · {results.length - missed.length} of {results.length}{" "}
          correct
        </h2>
        <p className="text-slate-600">
          {missed.length
            ? "Review the questions you missed, then try them again."
            : "You got every question in this round right."}
        </p>
        {missed.map((item) => (
          <div key={item.prompt} className="border-t pt-4">
            <p className="font-medium">{item.prompt}</p>
            <p className="mt-2 text-sm text-slate-600">
              {item.options[item.answer]} — {item.explanation}
            </p>
          </div>
        ))}
        <div className="flex flex-wrap gap-3">
          <button
            className={action}
            onClick={() => restart(missed.length ? missed : sets[subject])}
          >
            <PiArrowCounterClockwiseBold aria-hidden size={17} />
            {missed.length ? "Retry missed questions" : "Repeat full set"}
          </button>
          <button className={secondary} onClick={onExit}>
            Change subject
          </button>
        </div>
      </section>
    );

  return (
    <section className="mt-7">
      <div className="flex items-center justify-between gap-2 text-sm">
        <h2 className="font-semibold">
          {subject} · {results.length + 1} of {questions.length}
        </h2>
        <button
          onClick={onExit}
          className="min-h-11 text-sky-700 hover:underline"
        >
          End practice
        </button>
      </div>
      <div className="mb-7 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full bg-cyan-500"
          style={{
            width: ((results.length + 1) * 100) / questions.length + "%",
          }}
        />
      </div>
      <h3
        ref={heading}
        tabIndex={-1}
        aria-live="polite"
        className="scroll-mt-40 focus:!outline-none mb-6 text-xl font-medium leading-relaxed tracking-tight"
      >
        {q.prompt}
      </h3>
      {written ? (
        <div className="space-y-4">
          <textarea
            aria-label="Your answer"
            placeholder="Write your answer here"
            readOnly={revealed}
            className="min-h-32 w-full rounded-xl border border-slate-300 p-4"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {!revealed && (
            <button
              className={action}
              disabled={!text.trim()}
              onClick={() => setRevealed(true)}
            >
              Show answer
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {q.options.map((option, i) => {
            const good = revealed && i === q.answer;
            const bad = revealed && choice === i && !good;
            return (
              <button
                key={i}
                disabled={revealed}
                className={
                  "flex min-h-14 w-full items-center gap-4 rounded-xl border p-4 text-left " +
                  (good
                    ? "border-teal-600 bg-teal-50"
                    : bad
                      ? "border-rose-400 bg-rose-50"
                      : "border-slate-200 enabled:hover:border-sky-500 enabled:hover:bg-sky-50")
                }
                onClick={() => {
                  setChoice(i);
                  setRevealed(true);
                }}
              >
                <span className="text-sm font-semibold text-slate-500">
                  {"ABCD"[i]}
                </span>
                {option}
                {good ? (
                  <PiCheckBold
                    aria-label="Correct"
                    className="ml-auto shrink-0 text-teal-700"
                  />
                ) : bad ? (
                  <PiXBold
                    aria-label="Incorrect"
                    className="ml-auto shrink-0 text-rose-700"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      )}
      {revealed && (
        <div className="mt-5 space-y-4">
          <div role="status" className="rounded-2xl bg-sky-50 p-5">
            <p className="font-semibold">
              {written
                ? "Model answer"
                : choice === q.answer
                  ? "Correct"
                  : "Correct answer"}{" "}
              · {q.options[q.answer]}
            </p>
            <p className="mt-2 leading-relaxed text-slate-700">
              {q.explanation}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {written ? (
              <>
                <button className={secondary} onClick={() => next(false)}>
                  Needs work
                </button>
                <button className={action} onClick={() => next(true)}>
                  Got it
                </button>
              </>
            ) : (
              <button
                className={action}
                onClick={() => next(choice === q.answer)}
              >
                {results.length + 1 === questions.length
                  ? "See results"
                  : "Next question"}
                <PiArrowRightBold aria-hidden size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default function Practice({ written = false }: { written?: boolean }) {
  const [subject, setSubject] = useState("");
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 text-slate-900">
      <h1 className="study-title">Quick practice</h1>
      <nav
        aria-label="Practice format"
        className="mt-6 flex w-fit rounded-xl bg-slate-100 p-1 text-sm font-medium"
      >
        {["Multiple choice", "Written"].map((label, i) => (
          <Link
            key={label}
            aria-current={written === !!i ? "page" : undefined}
            className="rounded-lg px-4 py-3 aria-[current=page]:bg-white aria-[current=page]:text-sky-800 aria-[current=page]:shadow-sm"
            href={i ? "/theory-practice" : "/mcq-practice"}
          >
            {label}
          </Link>
        ))}
      </nav>
      {subject ? (
        <Round
          subject={subject}
          written={written}
          onExit={() => setSubject("")}
        />
      ) : (
        <>
          <p className="mb-6 mt-6 leading-relaxed text-slate-600">
            {written
              ? "Write your answers, compare them with the model answers and mark your own work."
              : "Choose a subject for a short quiz. Get an explanation after each answer and retry any questions you miss."}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(sets).map(([name, items]) => (
              <button
                key={name}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 text-left hover:border-sky-400 hover:bg-sky-50"
                onClick={() => setSubject(name)}
              >
                <SubjectIcon slug={name.toLowerCase().replaceAll(" ", "-")} />
                <span>
                  <span className="block font-medium">{name}</span>
                  <span className="text-sm text-slate-500">
                    {items.length} questions
                  </span>
                </span>
                <PiArrowRightBold aria-hidden size={17} className="ml-auto text-sky-700" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
