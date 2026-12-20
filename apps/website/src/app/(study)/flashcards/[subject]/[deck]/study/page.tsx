import StudyScreen from "@/components/flashcards/StudyScreen";
import { getLiveDeck } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ subject: string; deck: string }> };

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
  const found = await load(props);
  if (!found) notFound();
  const { subject, deck } = found;

  return (
    <StudyScreen
      title={deck.title}
      cards={deck.cards}
      exitHref={`/flashcards/${subject.slug}/${deck.slug}`}
    />
  );
}
