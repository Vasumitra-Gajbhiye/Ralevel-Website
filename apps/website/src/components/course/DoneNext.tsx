"use client";

import { lateTick } from "@/lib/course/read-marks";
import { PiArrowLeftBold, PiArrowRightBold, PiCheckBold } from "react-icons/pi";
import Link from "next/link";
import { useState } from "react";
import { useDone } from "./useDone";

export type Neighbour = { title: string; href: string };

const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold text-white";
const quiet = "inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-sky-700 hover:underline";

/**
 * The end of a page or an older lesson: one press ticks it off and goes on.
 * It is a link that also ticks, so without scripts it still goes on. Opening
 * or scrolling a page never ticks it, and a tick can always be taken off.
 */
export default function DoneNext({
  courseId,
  topicId,
  page,
  previous,
  next,
}: {
  courseId: string;
  topicId: string;
  /** The page, and every page its lesson has. Left out, the whole lesson is ticked. */
  page?: { id: string; all: readonly string[] };
  previous?: Neighbour;
  /** `last` is where the last page leads: back to the lesson, which shows what is left. */
  next?: Neighbour & { last?: boolean };
}) {
  const { pages, lessonDone, setLesson, setPage, failed } = useDone(courseId);
  // Ticked by this press, so the button stays as it is while the next page loads.
  const [leaving, setLeaving] = useState(false);
  const done = page ? Object.hasOwn(pages?.[topicId] ?? {}, page.id) : lessonDone(topicId);
  const set = (on: boolean) => (page ? setPage(topicId, page.id, on, page.all) : setLesson(topicId, on));
  const again = done && !leaving;
  // Still loading, or not known yet who is here. The next page keeps the tick instead. See LateTick.
  const known = pages !== null;

  return (
    <div className="max-w-[42rem]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {next ? (
          <Link
            href={known ? next.href : next.href + lateTick({ topicId, page: page?.id })}
            onClick={() => {
              if (done) return;
              setLeaving(true);
              if (known) set(true);
            }}
            className={`${button} ${leaving ? "bg-emerald-700" : "bg-sky-700 hover:bg-sky-800"}`}
          >
            {!again && <PiCheckBold aria-hidden size={18} />}
            {next.last ? (again ? "Back to the topic" : "Done") : again ? "Next" : "Done, next"}
            {!next.last && <PiArrowRightBold aria-hidden size={17} />}
          </Link>
        ) : (
          !done && (
            <button type="button" disabled={!known} onClick={() => set(true)} className={`${button} bg-sky-700 hover:bg-sky-800`}>
              <PiCheckBold aria-hidden size={18} />
              Done
            </button>
          )
        )}
        {again && (
          <span className="inline-flex items-center gap-3 text-sm font-medium text-emerald-800">
            <span className="inline-flex items-center gap-1.5">
              <PiCheckBold aria-hidden size={17} />
              Done
            </span>
            <button type="button" onClick={() => set(false)} className={quiet}>
              Undo<span className="sr-only">: take the tick off</span>
            </button>
          </span>
        )}
      </div>
      {next && !next.last && <p className="mt-3 text-sm text-slate-600">Next: {next.title}</p>}
      {failed && (
        <p role="status" className="mt-2 text-sm text-slate-600">
          Your browser is blocking this, so the tick wasn’t kept.
        </p>
      )}
      {previous && (
        <p className="mt-6">
          <Link href={previous.href} className={quiet}>
            <PiArrowLeftBold aria-hidden size={15} className="shrink-0" />
            <span>
              <span className="sr-only">Back to </span>
              {previous.title}
            </span>
          </Link>
        </p>
      )}
    </div>
  );
}
