import BackLink from "@/components/flashcards/BackLink";
import CardList from "@/components/flashcards/CardList";
import StudyAllLink from "@/components/flashcards/StudyAllLink";
import { deckMeta } from "@/lib/flashcards/browse";
import { getLiveDeck } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ subject: string; deck: string }> };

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
      deck.description || `${deck.title}: free A Level ${subject.subject} flashcards from r/alevel.`,
  };
}

export default async function DeckPage(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const { subject, deck } = found;
  const path = `/flashcards/${subject.slug}`;

  return (
    <div className="mx-auto min-h-[70lvh] max-w-3xl px-5 pb-24 pt-24">
      <BackLink href={path}>{subject.subject}</BackLink>
      <h1 className="mt-3 break-words text-3xl font-bold sm:text-4xl">{deck.title}</h1>
      <p className="mt-2 text-slate-500">{deckMeta(deck)}</p>
      {deck.description && <p className="mt-4 text-slate-700">{deck.description}</p>}
      <div className="mt-6 flex items-center gap-6">
        <Link
          href={`${path}/${deck.slug}/study`}
          className="inline-flex h-12 items-center rounded-full bg-blue-600 px-10 font-semibold text-white transition hover:bg-blue-700"
        >
          Study
        </Link>
        <StudyAllLink href={`${path}/${deck.slug}/study?all=1`} />
      </div>
      <CardList cards={deck.cards} />
    </div>
  );
}
