import { SubjectIcon } from "@/components/study/SubjectGrid";
import { plural } from "@/lib/flashcards/browse";
import Link from "next/link";
import ReturnLink from "@/components/course/ReturnLink";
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
    <div className="study-wrap min-h-[70lvh] pb-24 pt-6 sm:pt-8">
      <ReturnLink className="mb-2" />
      <BackLink href="/flashcards">All flashcards</BackLink>
      <header className="mb-8 mt-4 flex flex-wrap items-center gap-4 rounded-3xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100 p-6 sm:p-9">
        <SubjectIcon slug={subject.slug} />
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="study-title break-words">
            {subject.subject} flashcards
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {plural(decks.length, "deck")} ·{" "}
            {plural(
              decks.reduce((total, deck) => total + deck.cardCount, 0),
              "card",
            )}
          </p>
        </div>
        <Link
          className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-medium text-sky-800 shadow-sm hover:text-sky-600"
          href={`/resources/${subject.slug}`}
        >
          Subject resources
        </Link>
      </header>
      {decks.length > 0 ? (
        <Suspense fallback={<DeckList subject={subject.slug} decks={decks} />}>
          <SubjectDeckList subject={subject.slug} decks={decks} />
        </Suspense>
      ) : (
        <p className="text-slate-500">
          No decks for {subject.subject} yet. Check back soon.
        </p>
      )}
    </div>
  );
}
