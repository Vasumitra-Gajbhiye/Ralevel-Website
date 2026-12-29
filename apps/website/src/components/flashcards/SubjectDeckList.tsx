"use client";

import DeckList from "@/components/flashcards/DeckList";
import { useSubjectProgress } from "@/components/flashcards/useSubjectProgress";
import PersonalArea from "@/components/personal/PersonalArea";
import type { LiveDeckSummary } from "@/lib/flashcards/types";

/** The deck list with the signed-in student's progress on each deck. */
export default function SubjectDeckList({ subject, decks }: { subject: string; decks: LiveDeckSummary[] }) {
  const { phase, data } = useSubjectProgress(subject);
  return (
    <PersonalArea phase={phase}>
      <DeckList subject={subject} decks={decks} progress={data ?? {}} />
    </PersonalArea>
  );
}
