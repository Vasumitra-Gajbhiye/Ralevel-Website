"use client";

import StudyAllLink from "@/components/flashcards/StudyAllLink";
import { useSubjectProgress } from "@/components/flashcards/useSubjectProgress";
import PersonalArea from "@/components/personal/PersonalArea";
import { progressLine } from "@/lib/flashcards/browse";
import Link from "next/link";

/** The signed-in student's progress in this deck, with Study (or Continue) and Study all. */
export default function DeckProgress({ subject, deck }: { subject: string; deck: string }) {
  const { phase, data } = useSubjectProgress(subject);
  const progress = data?.[deck];
  const href = `/flashcards/${subject}/${deck}/study`;
  return (
    <PersonalArea phase={phase}>
      {progress && <p className="mt-4 text-sm font-medium text-slate-700">{progressLine(progress)}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3 sm:gap-6">
        <Link
          href={href}
          className="inline-flex h-12 items-center rounded-xl bg-sky-700 px-7 font-semibold text-white transition hover:bg-sky-800"
        >
          {progress ? "Continue" : "Study"}
        </Link>
        <StudyAllLink href={`${href}?all=1`} />
      </div>
    </PersonalArea>
  );
}
