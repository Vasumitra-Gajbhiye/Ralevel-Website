"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { checkTally, type TalliedCheck } from "@/lib/course/practice/check-tally";
import { loadChecks, PRACTICE_EVENT } from "@/lib/course/practice/session";
import { SYNCED_EVENT } from "@/lib/study/device";
import { useEffect, useState } from "react";

/**
 * How many of a section's checks have an answer on this device. It counts
 * answers, right or wrong, and nothing else: reading or scrolling never adds
 * to it, and it is never shown as a share of the section done.
 */
export default function CheckTally({ checks }: { checks: TalliedCheck[] }) {
  const { owner, ready } = useStudy();
  const key = JSON.stringify(checks);
  const [answered, setAnswered] = useState<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const count = () => setAnswered(checkTally(loadChecks(owner), JSON.parse(key)));
    count();
    window.addEventListener(PRACTICE_EVENT, count);
    window.addEventListener(SYNCED_EVENT, count);
    return () => {
      window.removeEventListener(PRACTICE_EVENT, count);
      window.removeEventListener(SYNCED_EVENT, count);
    };
  }, [owner, ready, key]);
  const total = checks.length;
  return (
    <p className="mt-1 text-sm text-slate-600">
      {total === 1 ? "1 check" : `${total} checks`}
      {answered ? ` · ${answered} answered` : ""}
    </p>
  );
}
