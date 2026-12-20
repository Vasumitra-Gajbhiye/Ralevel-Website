import { guardSection } from "@/lib/admin-access/page-guard";
import { canAccessSection } from "@/lib/admin-access/server";
import { decksWithAgentCards } from "@/lib/flashcards/agent/review";
import { DECK_VIEWS, listDecks, listSubjects, type DeckView } from "@/lib/flashcards/service";
import { getAuthSession } from "@/lib/getAuthSession";
import DecksClient from "./_components/DecksClient";

export const metadata = { title: "Flashcards | Admin" };

type SearchParams = Promise<{ q?: string; view?: string; page?: string }>;

export default async function AdminFlashcardsPage({ searchParams }: { searchParams: SearchParams }) {
  const denied = await guardSection("flashcards");
  if (denied) return denied;

  const params = await searchParams;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const view = DECK_VIEWS.includes(params.view as DeckView) ? (params.view as DeckView) : "all";
  const page = Math.max(1, parseInt(params.page ?? "1", 10) || 1);

  const session = await getAuthSession();
  const [decks, subjects, canPublish, canOpenDuet] = await Promise.all([
    listDecks({ q, view, page }),
    listSubjects(),
    canAccessSection(session?.userData.roles, "flashcard-publish"),
    canAccessSection(session?.userData.roles, "flashcard-duet"),
  ]);

  const duetIds = await decksWithAgentCards(decks.data.map(({ id }) => id));

  return (
    <DecksClient
      key={`${q}|${view}|${page}`}
      rows={decks.data}
      pagination={decks.pagination}
      subjects={subjects}
      q={q}
      view={view}
      canPublish={canPublish}
      canOpenDuet={canOpenDuet}
      duetIds={duetIds}
    />
  );
}
