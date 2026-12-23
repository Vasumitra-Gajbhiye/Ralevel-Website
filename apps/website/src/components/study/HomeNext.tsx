"use client";

import { useStudyPlan, useWaited } from "@/app/(others)/dashboard/useStudyPlan";
import DueToday, { AlsoReady } from "@/components/practice/DueToday";
import { useNotebook } from "@/components/practice/useNotebook";
import { dueChecks, homeTasks, NO_TASK } from "@/lib/study-dashboard";
import { useEffect, useState } from "react";
import ResumeStudy, { useRecentStudy } from "./ResumeStudy";

/** "2.1 Equations of motion", or how many topics a set covers. */
export function setTopic(topics: readonly string[], titles: Record<string, string>) {
  if (topics.length !== 1) return `${topics.length} topics`;
  return titles[topics[0]] ?? topics[0];
}

/**
 * What the home page offers first, and what goes with it. A set left part
 * way hides the reading link, and a check that is due is named beside it.
 * `first` is what was on the screen first: it keeps its place.
 */
export function homeLines(tasks: ReturnType<typeof homeTasks>, first: string | undefined) {
  const { main, also } = tasks;
  // The reading link was first, so anything that arrived later goes under it.
  if (first === NO_TASK) return { main: null, recent: "first" as const, also };
  return { main, recent: main?.kind === "set" ? (null as null) : ("last" as const), also };
}

/**
 * On the home page: one thing to go back to. The dashboard ranks the same
 * work the same way, so the two never disagree about a set or a check.
 */
export default function HomeNext({ course, topics = {} }: { course?: string; topics?: Record<string, string> }) {
  const plan = useStudyPlan(course);
  const { notebook, failed } = useNotebook(course);
  const waited = useWaited();
  // Nothing is offered until what could come first is known, so no line moves under a finger.
  const settled = !!plan && (!course || !!notebook || failed || waited);
  const [first, setFirst] = useState<string>();
  const tasks = homeTasks(
    {
      set: plan?.set && { ...plan.set, topic: setTopic(plan.set.topics, topics) },
      mistakes: dueChecks(course, notebook, "home"),
    },
    first,
  );
  const { last } = useRecentStudy();
  const now = tasks.main?.id ?? (last ? NO_TASK : undefined);
  useEffect(() => {
    // With nothing on the screen there is nothing to hold in place.
    if (settled && now) setFirst((was) => was ?? now);
  }, [settled, now]);
  if (!settled) return null;
  return <HomeLines {...homeLines(tasks, first)} />;
}

export function HomeLines({ main, recent, also }: ReturnType<typeof homeLines>) {
  return (
    <>
      {recent === "first" && <ResumeStudy />}
      {main && <DueToday task={main} />}
      {also.map((task) => (
        <AlsoReady key={task.id} task={task} />
      ))}
      {recent === "last" && <ResumeStudy />}
    </>
  );
}
