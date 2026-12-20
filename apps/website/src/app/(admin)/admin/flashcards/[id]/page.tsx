import { guardSection } from "@/lib/admin-access/page-guard";
import { canAccessSection } from "@/lib/admin-access/server";
import { getDeckChecks } from "@/lib/flashcards/agent/review";
import { FlashcardError } from "@/lib/flashcards/errors";
import { getDeck, listSubjects } from "@/lib/flashcards/service";
import { getAuthSession } from "@/lib/getAuthSession";
import { notFound } from "next/navigation";
import DeckEditor from "../_components/DeckEditor";

export const metadata = { title: "Edit deck | Admin" };

export default async function EditDeckPage({ params }: { params: Promise<{ id: string }> }) {
  const denied = await guardSection("flashcards");
  if (denied) return denied;

  const { id } = await params;
  const [deck, subjects, session] = await Promise.all([
    getDeck(id).catch((error) => {
      if (error instanceof FlashcardError && error.status === 404) return null;
      throw error;
    }),
    listSubjects(),
    getAuthSession(),
  ]);
  if (!deck || !session) notFound();

  const checks = await getDeckChecks(id);

  return (
    <DeckEditor
      // A publish, submit or discard brings new content, so start fresh.
      key={deck.revision}
      deck={deck}
      subjects={subjects}
      checks={checks}
      viewer={{
        userId: session.userData.id,
        canPublish: await canAccessSection(session.userData.roles, "flashcard-publish"),
      }}
    />
  );
}
