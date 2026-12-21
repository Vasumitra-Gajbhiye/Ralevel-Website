import DueCards from "@/components/flashcards/DueCards";
import { LinkBrowser } from "@/components/study/Library";
import { getStudyDecks } from "@/lib/data/study";
import { getFlashcardSubjects } from "@/lib/flashcards/public";
import { plural } from "@/lib/flashcards/browse";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

export const metadata = {
  title: "Flashcards | r/alevel",
  description:
    "Free A Level flashcards by subject, made and checked by the r/alevel team.",
};

export default async function FlashcardsPage() {
  await connection();
  const [subjects, decks] = await Promise.all([
    getFlashcardSubjects(),
    getStudyDecks(),
  ]);
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="study-title">Flashcards</h1>
      <p className="mb-6 mt-3 text-slate-600">
        Choose a deck to practise recall. Sign in to save your progress and
        review cards when they’re due.
      </p>
      <Suspense fallback={null}>
        <DueCards />
      </Suspense>
      {subjects.length ? (
        <>
          <div className="mb-7 flex flex-wrap gap-2">
            {subjects.map((s) => (
              <Link
                key={s.slug}
                className="rounded-xl bg-sky-50 px-4 py-3 text-sm font-medium text-sky-800 hover:bg-sky-100"
                href={"/flashcards/" + s.slug}
              >
                {s.subject} · {plural(s.decks, "deck")}
              </Link>
            ))}
          </div>
          <LinkBrowser items={decks} label="Search decks, subjects or topics" />
        </>
      ) : (
        <p className="text-slate-600">
          No decks yet.{" "}
          <Link className="text-sky-700 underline" href="/mcq-practice">
            Try a practice set
          </Link>
        </p>
      )}
    </div>
  );
}
