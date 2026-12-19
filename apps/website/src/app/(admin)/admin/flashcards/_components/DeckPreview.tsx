"use client";

import CardText, { cardSides } from "@/components/flashcards/CardText";
import { diffCards, type CardChange } from "@/lib/flashcards/diff";
import type { Card } from "@/lib/flashcards/types";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";

const CHANGE_STYLES = {
  new: { label: "New", className: "bg-emerald-50 text-emerald-700" },
  edited: { label: "Edited", className: "bg-amber-50 text-amber-800" },
  removed: { label: "Removed", className: "bg-red-50 text-red-700" },
};

export function ChangeBadge({ change }: { change: CardChange | "removed" }) {
  if (!change) return null;
  const { label, className } = CHANGE_STYLES[change];
  return (
    <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-xs font-medium", className)}>
      {label}
    </span>
  );
}

function CardBody({ card }: { card: Card }) {
  const { front, back } = cardSides(card);
  return (
    <div className="space-y-2 text-sm">
      <CardText className="font-medium text-slate-900">{front}</CardText>
      <CardText className="text-slate-700">{back}</CardText>
      {card.type === "basic" && card.hint && (
        <div className="text-slate-500">
          <span className="text-xs font-medium">Hint</span>
          <CardText>{card.hint}</CardText>
        </div>
      )}
      {card.explanation && (
        <div className="text-slate-500">
          <span className="text-xs font-medium">Explanation</span>
          <CardText>{card.explanation}</CardText>
        </div>
      )}
    </div>
  );
}

/** Every card as students will see it, with changes marked against the live deck. */
export default function DeckPreview({ cards, live }: { cards: Card[]; live: Card[] | null }) {
  const diff = useMemo(() => (live ? diffCards(live, cards) : null), [live, cards]);
  const before = useMemo(() => new Map(live?.map((card) => [card.id, card])), [live]);
  const changed = diff ? [...diff.changes.values()].filter(Boolean).length + diff.removed.length : 0;
  const [changesOnly, setChangesOnly] = useState(changed > 0);

  const shown = cards
    .map((card, index) => ({ card, index, change: diff?.changes.get(card.id) ?? null }))
    .filter((row) => !changesOnly || row.change);

  return (
    <div className="space-y-3">
      {diff && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={changesOnly}
            onChange={(e) => setChangesOnly(e.target.checked)}
            className="h-4 w-4 accent-blue-600"
          />
          Changes only
          <span className="text-slate-400">
            {changed === 0 ? "No card has changed since it went live" : `${changed} changed`}
          </span>
        </label>
      )}
      <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {shown.map(({ card, index, change }) => {
          const old = change === "edited" ? before.get(card.id) : undefined;
          return (
            <li
              key={card.id}
              className="flex gap-3 p-4 [contain-intrinsic-size:auto_120px] [content-visibility:auto]"
            >
              <span className="w-6 shrink-0 text-right text-sm tabular-nums text-slate-400">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-3">
                <CardBody card={card} />
                {old && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-xs font-medium text-slate-500">
                      Show the live version
                    </summary>
                    <div className="mt-2 border-l-2 border-slate-200 pl-3">
                      <CardBody card={old} />
                    </div>
                  </details>
                )}
              </div>
              <div>
                <ChangeBadge change={change} />
              </div>
            </li>
          );
        })}
        {diff?.removed.map((card) => (
          <li key={card.id} className="flex gap-3 p-4">
            <span className="w-6 shrink-0" />
            <div className="min-w-0 flex-1 opacity-60">
              <CardBody card={card} />
            </div>
            <div>
              <ChangeBadge change="removed" />
            </div>
          </li>
        ))}
        {shown.length === 0 && !diff?.removed.length && (
          <li className="p-10 text-center text-sm text-slate-500">
            {changesOnly ? "Nothing has changed." : "No cards yet."}
          </li>
        )}
      </ol>
    </div>
  );
}
