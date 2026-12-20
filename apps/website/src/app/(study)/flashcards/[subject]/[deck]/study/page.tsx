import { EndPage, SECONDARY } from "@/components/flashcards/EndScreen";
import StudyScreen from "@/components/flashcards/StudyScreen";
import { plural } from "@/lib/flashcards/browse";
import { getDeckCards } from "@/lib/flashcards/progress";
import { getLiveDeck } from "@/lib/flashcards/public";
import { getAuthSession } from "@/lib/getAuthSession";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = {
  params: Promise<{ subject: string; deck: string }>;
  searchParams: Promise<{ all?: string }>;
};

async function load({ params }: Props) {
  const { subject, deck } = await params;
  return getLiveDeck(subject, deck);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  return {
    title: found ? `Study: ${found.deck.title} | r/alevel` : "Flashcards | r/alevel",
    // The deck page is the one to find in search.
    robots: { index: false },
  };
}

// Outside the (others) group, so there is no site header or footer here.
export default async function StudyPage(props: Props) {
  const [found, { all }, session] = await Promise.all([
    load(props),
    props.searchParams,
    getAuthSession(),
  ]);
  if (!found) notFound();
  const { subject, deck } = found;
  const path = `/flashcards/${subject.slug}/${deck.slug}`;
  const exit = { href: path, label: "Back to deck" };

  const everyCard = !session || all !== undefined;
  const cards = everyCard
    ? deck.cards.map((card) => ({ ...card, deckId: deck.id }))
    : await getDeckCards(session.userData.id, deck);
  const studyAll = {
    href: `${path}/study?all=1`,
    label: `Study all ${plural(deck.cards.length, "card")}`,
  };

  if (cards.length === 0) {
    return (
      <EndPage title="You're all caught up" detail="No cards in this deck are due." exit={exit}>
        <Link href={studyAll.href} className={SECONDARY}>
          {studyAll.label}
        </Link>
      </EndPage>
    );
  }
  return (
    <StudyScreen
      // A fresh sitting when switching to every card.
      key={everyCard ? "all" : "due"}
      title={deck.title}
      cards={cards}
      exit={exit}
      signedIn={Boolean(session)}
      again={cards.length < deck.cards.length ? studyAll : "restart"}
    />
  );
}
