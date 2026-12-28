import DeckHero from "@/components/flashcards/DeckHero";
import DeckLibrary from "@/components/flashcards/DeckLibrary";
import DueCards from "@/components/flashcards/DueCards";
import { getStudyDecks } from "@/lib/data/study";
import { getLiveDeck } from "@/lib/flashcards/public";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";

export const metadata = {
  title: "A Level flashcards | r/alevel",
  description:
    "Preview A Level flashcards, save decks by subject and review cards as they come due.",
};

// The same page for everyone. DueCards counts a signed-in student's cards in the browser.
export const revalidate = 300;

export default async function FlashcardsPage() {
  const decks = await getStudyDecks();
  const first = decks.find((deck) => deck.cardCount > 0);
  const preview = first ? await getLiveDeck(first.subject, first.slug) : null;
  return (
    <div className="study-wrap pb-20 pt-6 sm:pt-8">
      <DeckHero subject={first?.name ?? ""} cards={preview?.deck.cards}>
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
            <PiArrowRightBold aria-hidden size={18} />
          </Link>
        )}
      </DeckHero>
      <DueCards>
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
      </DueCards>
    </div>
  );
}
