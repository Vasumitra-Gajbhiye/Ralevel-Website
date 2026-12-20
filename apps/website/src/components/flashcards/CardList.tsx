"use client";

import CardText, { cardSides } from "@/components/flashcards/CardText";
import { plural } from "@/lib/flashcards/browse";
import type { Card } from "@/lib/flashcards/types";
import { useState } from "react";

/** Formulas are slow to draw, so long decks start with the first few cards. */
const FIRST = 20;

export default function CardList({ cards }: { cards: Card[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? cards : cards.slice(0, FIRST);

  return (
    <section className="mt-12">
      <h2 className="mb-3 text-lg font-semibold text-slate-900">Cards in this deck</h2>
      <ol className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
        {shown.map((card) => {
          const { front, back } = cardSides(card);
          return (
            <li
              key={card.id}
              className="grid gap-2 p-4 [contain-intrinsic-size:auto_80px] [content-visibility:auto] sm:grid-cols-2 sm:gap-6"
            >
              {card.type === "basic" ? (
                <>
                  <CardText className="min-w-0 font-medium text-slate-900">{front}</CardText>
                  <CardText className="min-w-0 text-slate-700">{back}</CardText>
                </>
              ) : (
                <CardText className="min-w-0 text-slate-900 sm:col-span-2">{back}</CardText>
              )}
            </li>
          );
        })}
      </ol>
      {shown.length < cards.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-4 text-sm font-medium text-blue-600 hover:underline"
        >
          Show all {plural(cards.length, "card")}
        </button>
      )}
    </section>
  );
}
