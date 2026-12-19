"use client";

import CardText, { cardSides } from "@/components/flashcards/CardText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deckBytes, partTitle, splitDeck, type CheckedCard } from "@/lib/flashcards/import/cards";
import { placeholdersIn } from "@/lib/flashcards/import/images";
import { cn } from "@/lib/utils";
import { MAX_CARDS_PER_DECK, MAX_DECK_BYTES } from "@/lib/validation/flashcards";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Field, SubjectSelect } from "../fields";
import type { CheckedDeck, Subject, TargetDeck } from "./ImportDialog";
import type { ImportJob } from "./ResultStep";

const PAGE = 30;
const cardCount = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "card" : "cards"}`;

export default function CheckStep({
  decks,
  onDecks,
  chosen,
  onChosen,
  subjects,
  subject,
  onSubject,
  target,
  onBack,
  onImport,
}: {
  decks: CheckedDeck[];
  onDecks: (decks: CheckedDeck[]) => void;
  chosen: ReadonlySet<string>;
  onChosen: (chosen: ReadonlySet<string>) => void;
  subjects: Subject[];
  subject: string;
  onSubject: (slug: string) => void;
  target?: TargetDeck;
  onBack: () => void;
  onImport: (jobs: ImportJob[]) => void;
}) {
  const [skippedOnly, setSkippedOnly] = useState(false);
  const plans = decks.map((deck) => {
    const cards = deck.cards.filter((card) => chosen.has(card.id));
    return { deck, cards, parts: target ? [cards] : splitDeck(cards) };
  });
  const filled = plans.filter((plan) => plan.cards.length);
  const ready = chosen.size;
  const skipped = decks.reduce((sum, deck) => sum + deck.cards.length, 0) - ready;

  function problem(): string | null {
    if (!ready) return "Choose at least one card.";
    if (target) {
      const room = MAX_CARDS_PER_DECK - target.cards.length;
      if (ready > room) {
        return `This deck has room for ${cardCount(Math.max(0, room))}. Untick some, or import them as a new deck.`;
      }
      const bytes = deckBytes([
        ...target.cards,
        ...filled.flatMap((plan) => plan.cards.map((c) => c.card)),
      ]);
      return bytes > MAX_DECK_BYTES
        ? "That's too much text for one deck. Import it as a new deck."
        : null;
    }
    if (!subject) return "Choose a subject.";
    return filled.some((plan) => !plan.deck.title.trim()) ? "Give each deck a title." : null;
  }
  const blocked = problem();

  const jobs = (): ImportJob[] =>
    filled.flatMap(({ deck, parts }) =>
      parts.map((cards, index) => ({
        id: `${deck.id}-${index}`,
        title: target ? "" : partTitle(deck.title, index, parts.length),
        description: deck.description,
        topic: deck.topic,
        cards,
        state: "waiting" as const,
      })),
    );

  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(chosen);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChosen(next);
  };

  return (
    <div className="min-w-0 space-y-4">
      {!target && (
        <Field label="Subject">
          <SubjectSelect subjects={subjects} value={subject} onChange={onSubject} />
        </Field>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <span>
          {cardCount(ready)} to import
          {skipped > 0 && `, ${skipped.toLocaleString("en")} skipped`}
        </span>
        {(skipped > 0 || skippedOnly) && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={skippedOnly}
              onChange={(e) => setSkippedOnly(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            Skipped only
          </label>
        )}
      </div>

      <div className="max-h-[50dvh] space-y-3 overflow-y-auto">
        {plans.map(({ deck, cards, parts }) => (
          <DeckSection
            key={deck.id}
            deck={deck}
            chosen={chosen}
            chosenCount={cards.length}
            partCount={parts.length}
            titled={!target}
            startOpen={decks.length === 1}
            skippedOnly={skippedOnly}
            onTitle={(title) => onDecks(decks.map((d) => (d.id === deck.id ? { ...d, title } : d)))}
            onToggle={toggle}
          />
        ))}
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" onClick={onBack}>
          Back
        </Button>
        <p className="min-w-0 flex-1 text-right text-xs text-slate-500">
          {blocked ?? (target ? "" : "They're saved as drafts.")}
        </p>
        <Button
          type="button"
          disabled={blocked !== null}
          onClick={() => onImport(jobs())}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          Import {cardCount(ready)}
        </Button>
      </div>
    </div>
  );
}

function DeckSection({
  deck,
  chosen,
  chosenCount,
  partCount,
  titled,
  startOpen,
  skippedOnly,
  onTitle,
  onToggle,
}: {
  deck: CheckedDeck;
  chosen: ReadonlySet<string>;
  chosenCount: number;
  partCount: number;
  titled: boolean;
  startOpen: boolean;
  skippedOnly: boolean;
  onTitle: (title: string) => void;
  onToggle: (ids: string[], on: boolean) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const [limit, setLimit] = useState(PAGE);
  const usable = deck.cards.filter((card) => card.canImport).map((card) => card.id);
  const rows = deck.cards
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => !skippedOnly || !chosen.has(card.id));

  return (
    <section className="rounded-xl border border-slate-200">
      <div className="flex items-center gap-3 p-3">
        <input
          type="checkbox"
          aria-label="Import every card in this deck"
          checked={chosenCount > 0}
          disabled={!usable.length}
          onChange={(e) =>
            onToggle(
              e.target.checked
                ? deck.cards.filter((card) => !card.issue).map((card) => card.id)
                : usable,
              e.target.checked,
            )
          }
          className="h-4 w-4 shrink-0 accent-blue-600"
        />
        {titled && (
          <Input
            aria-label="Deck title"
            value={deck.title}
            onChange={(e) => onTitle(e.target.value)}
            maxLength={120}
            placeholder="Deck title"
            className="min-w-0 flex-1 bg-white"
          />
        )}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className={cn(
            "flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900",
            !titled && "flex-1",
          )}
        >
          {cardCount(chosenCount)}
          {partCount > 1 && `, ${partCount} decks`}
          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {partCount > 1 && (
        <p className="px-3 pb-3 text-xs text-slate-500">
          This is over the limit for one deck, so it will be split into {partCount} parts.
        </p>
      )}
      {open && (
        <ol className="divide-y divide-slate-100 border-t border-slate-100">
          {rows.slice(0, limit).map(({ card, index }) => (
            <CardRow
              key={card.id}
              item={card}
              number={index + 1}
              checked={chosen.has(card.id)}
              onToggle={(on) => onToggle([card.id], on)}
            />
          ))}
          {rows.length === 0 && (
            <li className="p-4 text-center text-sm text-slate-500">Nothing skipped here.</li>
          )}
          {rows.length > limit && (
            <li>
              <button
                type="button"
                onClick={() => setLimit((current) => current + PAGE)}
                className="w-full p-3 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                Show more ({(rows.length - limit).toLocaleString("en")} left)
              </button>
            </li>
          )}
        </ol>
      )}
    </section>
  );
}

/** Images only show once they're uploaded, so mark where they'll be. */
const withImageNotes = (text: string) =>
  placeholdersIn(text).length ? text.replace(/!\[[^\]]*\]\(anki-image:\d+\)/g, "*[image]*") : text;

function CardRow({
  item,
  number,
  checked,
  onToggle,
}: {
  item: CheckedCard;
  number: number;
  checked: boolean;
  onToggle: (on: boolean) => void;
}) {
  const { front, back } = cardSides(item.card);
  return (
    <li className="flex gap-3 p-3 text-sm">
      <input
        type="checkbox"
        aria-label={`Import card ${number}`}
        checked={checked}
        disabled={!item.canImport}
        onChange={(e) => onToggle(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
      />
      <span className="mt-0.5 w-6 shrink-0 text-right text-xs tabular-nums text-slate-400">
        {number}
      </span>
      <div className={cn("min-w-0 flex-1 space-y-1", !checked && "opacity-60")}>
        <CardText className="font-medium text-slate-900">{withImageNotes(front)}</CardText>
        <CardText className="text-slate-700">{withImageNotes(back)}</CardText>
      </div>
      {item.issue && (
        <span
          className={cn(
            "max-w-40 shrink-0 text-right text-xs",
            item.canImport ? "text-amber-700" : "text-red-600",
          )}
        >
          {item.issue}
        </span>
      )}
    </li>
  );
}
