"use client";

import { recentPage } from "@/components/study/ResumeStudy";
import { useStudy } from "@/components/study/StudyAccount";
import { localToday } from "@/lib/course/practice/log";
import { loadSessions, PRACTICE_EVENT, questionNumber, setItems, unfinished } from "@/lib/course/practice/session";
import { sessionHref } from "@/lib/course/practice/urls";
import { loadMarks, READ_EVENT, type ReadMarks } from "@/lib/course/read-marks";
import { latestReading, loadReadings, READING_EVENT, type Reading } from "@/lib/course/reading";
import { clientNow } from "@/lib/study/clock";
import { SYNCED_EVENT } from "@/lib/study/device";
import type { Owner } from "@/lib/study/owner";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const DAY = 24 * 60 * 60 * 1000;
/** A set left longer than this is on the practice page, not at the top of the day. */
const SET_LASTS = 7 * DAY;

type Plan = {
  /** The last lesson opened that isn't marked read. */
  lesson: Reading | null;
  recent: { title: string; path: string } | null;
  /** `question` is the one the set is on, of its own `total`. Extras are never counted. */
  set: { href: string; topics: string[]; answered: number; total: number; question: number } | null;
  marks: ReadMarks;
};

/** Waits this long for what a student missed before suggesting something else. */
const PATIENCE = 2500;

/** True once the wait for late work is over, so a first suggestion can be shown without it. */
export function useWaited() {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), PATIENCE);
    return () => window.clearTimeout(timer);
  }, []);
  return waited;
}

/** What this device knows about a student's own work. Null until it has been read. */
export function useStudyPlan(course?: string): Plan | null {
  const { owner, ready } = useStudy();
  // Kept with whose it is, so a change of account never shows the last student's work.
  const [held, setHeld] = useState<{ owner: Owner; plan: Plan } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const setPlan = (plan: Plan) => setHeld({ owner, plan });
    const read = () => {
      const marks = loadMarks(owner);
      const readings = Object.entries(loadReadings(owner)).filter(([id, r]) => !Object.hasOwn(marks[id] ?? {}, r.topicId));
      const set = course ? unfinished(loadSessions(owner), course) : null;
      const items = set ? setItems(set) : [];
      const answered = items.filter((item) => item.attempt).length;
      setPlan({
        marks,
        lesson: latestReading(Object.fromEntries(readings)),
        recent: recentPage(),
        set:
          set && answered && clientNow() - set.updatedAt < SET_LASTS
            ? { href: sessionHref(set.id), topics: set.topics, answered, total: items.length, question: questionNumber(set) }
            : null,
      });
    };
    read();
    const events = [READ_EVENT, READING_EVENT, PRACTICE_EVENT, SYNCED_EVENT, "storage"];
    for (const event of events) window.addEventListener(event, read);
    return () => {
      for (const event of events) window.removeEventListener(event, read);
    };
  }, [course, owner, ready]);
  return held && held.owner === owner ? held.plan : null;
}

/** A page left open overnight still says yesterday's things, so it asks again. */
export function useNewDay() {
  const router = useRouter();
  useEffect(() => {
    let day = localToday(clientNow());
    const check = () => {
      const now = localToday(clientNow());
      if (document.visibilityState !== "visible" || now === day) return;
      day = now;
      router.refresh();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [router]);
}
