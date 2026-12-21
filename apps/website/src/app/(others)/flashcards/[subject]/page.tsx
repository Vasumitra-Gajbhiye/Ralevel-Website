import BackLink from "@/components/flashcards/BackLink";
import DeckList from "@/components/flashcards/DeckList";
import SubjectDeckList from "@/components/flashcards/SubjectDeckList";
import { getSubjectDecks } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

type Props = { params: Promise<{ subject: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getSubjectDecks((await params).subject);
  if (!found) return { title: "Flashcards | r/alevel" };
  const name = found.subject.subject;
  return {
    title: `${name} flashcards | r/alevel`,
    description: `Free A Level ${name} flashcards, made and checked by the r/alevel team.`,
  };
}

export default async function SubjectFlashcardsPage({ params }: Props) {
  const found = await getSubjectDecks((await params).subject);
  if (!found) notFound();
  const { subject, decks } = found;

  return (
    <div className="mx-auto min-h-[70lvh] max-w-3xl px-5 pb-24 pt-24">
      <BackLink href="/flashcards">All subjects</BackLink>
      <h1 className="mb-8 mt-3 text-3xl font-bold sm:text-4xl">{subject.subject} flashcards</h1>
      {decks.length > 0 ? (
        <Suspense fallback={<DeckList subject={subject.slug} decks={decks} />}>
          <SubjectDeckList subject={subject.slug} decks={decks} />
        </Suspense>
      ) : (
        <p className="text-slate-500">No decks for {subject.subject} yet. Check back soon.</p>
      )}
    </div>
  );
}
