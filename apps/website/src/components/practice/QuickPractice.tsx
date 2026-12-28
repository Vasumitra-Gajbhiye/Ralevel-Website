"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { loadSeen, loadSessions, PRACTICE_EVENT } from "@/lib/course/practice/session";
import { quickPractice, type QuickPracticeOffer, type SectionScope } from "@/lib/course/practice/quick";
import { SYNCED_EVENT } from "@/lib/study/device";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";
import { useEffect, useState } from "react";
import { quiet, secondary } from "./Question";

/**
 * After a section of Quick revision: a short set on that section alone, with
 * the whole topic one quieter tap away. How many questions it opens is said
 * before it starts, once this browser knows what has been answered.
 */
export default function QuickPractice({ scope, questions, title, topicTitle }: { scope: SectionScope; questions: readonly string[]; title: string; topicTitle: string }) {
  const { owner, ready } = useStudy();
  const [offer, setOffer] = useState<QuickPracticeOffer | null>(null);
  useEffect(() => {
    if (!ready) return;
    const read = () => setOffer(quickPractice(scope, questions, loadSeen(owner), loadSessions(owner)));
    read();
    const events = [PRACTICE_EVENT, SYNCED_EVENT];
    for (const event of events) window.addEventListener(event, read);
    return () => {
      for (const event of events) window.removeEventListener(event, read);
    };
    // The lesson page builds these once, on the server.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, ready]);
  if (!questions.length) return null;
  const shown = offer ?? quickPractice(scope, questions, null, []);
  return (
    <div className="mt-5 flex max-w-[42rem] flex-wrap items-center gap-x-5 gap-y-1 text-base">
      <Link
        href={shown.href}
        // Opening a practice address starts a set, so it waits for a tap.
        prefetch={false}
        className={secondary}
      >
        {shown.label}
        <span className="sr-only"> on {title}</span>
        <PiArrowRightBold aria-hidden size={17} />
      </Link>
      <Link href={shown.setup} prefetch={false} className={quiet}>
        All of {topicTitle}
      </Link>
      {shown.note && <p className="basis-full text-sm text-slate-600">{shown.note}</p>}
    </div>
  );
}
