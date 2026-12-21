import CardText, { cardSides } from "@/components/flashcards/CardText";
import DeckPreview from "@/components/flashcards/DeckPreview";
import DeckLibrary from "@/components/flashcards/DeckLibrary";
import DueCards from "@/components/flashcards/DueCards";
import { getStudyDecks } from "@/lib/data/study";
import { getLiveDeck } from "@/lib/flashcards/public";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

export const metadata = {
  title: "A Level flashcards | r/alevel",
  description:
    "Preview A Level flashcards, save decks by subject and review cards as they come due.",
};

export default async function FlashcardsPage() {
  await connection();
  const decks = await getStudyDecks();
  const first = decks.find((deck) => deck.cardCount > 0);
  const preview = first ? await getLiveDeck(first.subject, first.slug) : null;
  const slides =
    preview?.deck.cards.slice(0, 4).map((card) => {
      const { front, back } = cardSides(card);
      return {
        front: <CardText>{front}</CardText>,
        back: <CardText>{back}</CardText>,
      };
    }) ?? [];
  return (
    <div className="study-wrap pb-20 pt-6 sm:pt-8">
      <section className="relative isolate grid items-center gap-7 overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-200 px-5 py-8 sm:p-10 md:grid-cols-2 lg:px-14 lg:py-12">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-30 [background-image:radial-gradient(#0e91b5_0.9px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(110deg,transparent_32%,black)]" />
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.045em] text-slate-900 sm:text-5xl lg:text-[3.5rem]">
            Flashcards
          </h1>
          <p className="mt-4 max-w-sm leading-relaxed text-slate-600">
            Try a few cards, then start a study session to rate your recall and
            revisit tricky questions.
          </p>
          {first && preview && (
            <Link
              href={first.href + "/study"}
              className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 active:scale-[0.98]"
            >
              Study {first.name}
              <ArrowRight size={18} />
            </Link>
          )}
        </div>
        {first && slides.length > 0 && (
          <DeckPreview subject={first.name} slides={slides} />
        )}
      </section>
      <Suspense fallback={null}>
        <DueCards />
      </Suspense>
      {decks.length ? (
        <DeckLibrary decks={decks} />
      ) : (
        <p className="mt-8 text-slate-600">
          No published decks yet.{" "}
          <Link className="text-sky-700 underline" href="/mcq-practice">
            Try a practice set
          </Link>
        </p>
      )}
    </div>
  );
}
