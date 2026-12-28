"use client";

import { finished, loadSessions, type PracticeSession, questionNumber, setItems, unfinished } from "@/lib/course/practice/session";
import { sessionHref, startHref } from "@/lib/course/practice/urls";
import { PiArrowRightBold } from "react-icons/pi";
import { useStudy } from "@/components/study/StudyAccount";
import { SYNCED_EVENT } from "@/lib/study/device";
import Link from "next/link";
import { useEffect, useState } from "react";
import { primary } from "./Question";

/** "question 3 of 5", or what is left after the last one. */
export function placeIn(session: PracticeSession) {
  if (finished(session)) return "results";
  const number = questionNumber(session);
  return number ? `question ${number} of ${setItems(session).length}` : "in progress";
}

/** Starts a short set on one lesson, or returns to the one in progress. */
export default function PracticeLink(props: { course: string; topics: string[]; explicitEdition?: boolean }) {
  const { course, topics } = props;
  const [topic] = topics;
  const [saved, setSaved] = useState<PracticeSession | null>(null);
  const { owner, ready } = useStudy();
  useEffect(() => {
    if (!ready) return;
    const read = () => setSaved(unfinished(loadSessions(owner), course, topic));
    read();
    window.addEventListener(SYNCED_EVENT, read);
    return () => window.removeEventListener(SYNCED_EVENT, read);
  }, [course, topic, owner, ready]);
  return (
    <Link href={saved ? sessionHref(saved.id) : startHref({ ...props, from: "lesson" })} prefetch={false} className={primary}>
      {saved ? `Resume practice, ${placeIn(saved)}` : "Practise this topic"}
      <PiArrowRightBold aria-hidden size={17} />
    </Link>
  );
}
