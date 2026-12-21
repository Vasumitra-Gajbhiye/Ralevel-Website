import CardText, { cardSides } from "@/components/flashcards/CardText";
import DeckPreview from "@/components/flashcards/DeckPreview";
import type { Card } from "@/lib/flashcards/types";
import type { ReactNode } from "react";

export default function DeckHero({
  subject,
  cards = [],
  children,
}: {
  subject: string;
  cards?: Card[];
  children: ReactNode;
}) {
  const slides = cards.slice(0, 4).map((card) => {
    const { front, back } = cardSides(card);
    return {
      front: <CardText>{front}</CardText>,
      back: <CardText>{back}</CardText>,
    };
  });
  return (
    <section
      className={`relative isolate grid items-center gap-7 overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-200 px-5 py-8 sm:p-10 ${slides.length ? "md:grid-cols-2" : ""} lg:px-14 lg:py-12`}
    >
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-30 [background-image:radial-gradient(#0e91b5_0.9px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(110deg,transparent_32%,black)]" />

      <div className="min-w-0">{children}</div>
      {slides.length > 0 && <DeckPreview subject={subject} slides={slides} />}
    </section>
  );
}
