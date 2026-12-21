import DeckList from "@/components/flashcards/DeckList";
import { getSubjectCardIds } from "@/lib/flashcards/public";
import { getSubjectProgress, type DeckProgress } from "@/lib/flashcards/stats";
import type { LiveDeckSummary } from "@/lib/flashcards/types";
import { getAuthSession } from "@/lib/getAuthSession";

/** The deck list with the signed-in student's progress on each deck. */
export default async function SubjectDeckList({
  subject,
  decks,
}: {
  subject: string;
  decks: LiveDeckSummary[];
}) {
  return <DeckList subject={subject} decks={decks} progress={await load(subject)} />;
}

async function load(subject: string): Promise<Record<string, DeckProgress>> {
  try {
    const session = await getAuthSession();
    if (!session) return {};
    return await getSubjectProgress(session.userData.id, await getSubjectCardIds(subject));
  } catch (error) {
    // The decks should still show.
    console.error("Loading subject progress failed:", error);
    return {};
  }
}
