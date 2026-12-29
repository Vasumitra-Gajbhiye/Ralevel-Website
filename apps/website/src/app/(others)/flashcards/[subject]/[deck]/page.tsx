import DeckHero from "@/components/flashcards/DeckHero";
import { RememberStudy } from "@/components/study/ResumeStudy";
import BackLink from "@/components/flashcards/BackLink";
import CardList from "@/components/flashcards/CardList";
import DeckProgress from "@/components/flashcards/DeckProgress";
import { deckMeta } from "@/lib/flashcards/browse";
import { getLiveDeck } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ subject: string; deck: string }> };

export const revalidate = 300;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

async function load({ params }: Props) {
  const { subject, deck } = await params;
  return getLiveDeck(subject, deck);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  if (!found) return { title: "Flashcards | r/alevel" };
  const { subject, deck } = found;
  return {
    title: `${deck.title} | ${subject.subject} flashcards | r/alevel`,
    description:
      deck.description ||
      `${deck.title}: free A Level ${subject.subject} flashcards from r/alevel.`,
  };
}

export default async function DeckPage(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const { subject, deck } = found;

  return (
    <div className="study-wrap min-h-[70lvh] pb-24 pt-6 sm:pt-8">
      <RememberStudy title={deck.title} />
      <DeckHero subject={subject.subject} cards={deck.cards}>
        <BackLink href={`/flashcards/${subject.slug}`}>{subject.subject}</BackLink>
        <h1 className="study-title mt-3 break-words">{deck.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{deckMeta(deck)}</p>
        {deck.description && (
          <p className="mt-4 break-words text-slate-700">{deck.description}</p>
        )}
        <DeckProgress subject={subject.slug} deck={deck.slug} />
      </DeckHero>
      <CardList cards={deck.cards} />
    </div>
  );
}
