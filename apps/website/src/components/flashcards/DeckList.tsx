"use client";

import { boardChoices, deckMeta, forBoard, groupByTopic } from "@/lib/flashcards/browse";
import type { DeckProgress } from "@/lib/flashcards/stats";
import type { LiveDeckSummary } from "@/lib/flashcards/types";
import { cn } from "@/lib/utils";
import { PiCaretRightBold } from "react-icons/pi";
import Link from "next/link";
import { useState } from "react";

/** A subject's decks by topic, with a board filter when there's a choice. */
export default function DeckList({
  subject,
  decks,
  progress = {},
}: {
  subject: string;
  decks: LiveDeckSummary[];
  /** The signed-in student's started decks, by slug. */
  progress?: Record<string, DeckProgress>;
}) {
  const [board, setBoard] = useState("");
  const boards = boardChoices(decks);
  const groups = groupByTopic(forBoard(decks, board));

  return (
    <>
      {boards.length > 0 && (
        <div role="group" aria-label="Exam board" className="mb-8 flex flex-wrap gap-2">
          {["", ...boards].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={board === value}
              onClick={() => setBoard(value)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition",
                board === value
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 text-slate-600 hover:border-slate-400",
              )}
            >
              {value || "All boards"}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-10">
        {groups.map((group) => (
          <section key={group.topic}>
            {(group.topic || groups.length > 1) && (
              <h2 className="mb-3 text-lg font-semibold text-slate-900">{group.topic || "Other"}</h2>
            )}
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
              {group.decks.map((deck) => (
                <li key={deck.slug}>
                  <Link
                    href={`/flashcards/${subject}/${deck.slug}`}
                    // Each one would bring all its cards.
                    prefetch={false}
                    className="flex items-center gap-4 p-4 transition hover:bg-slate-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium text-slate-900">
                        {deck.title}
                      </span>
                      <span className="mt-0.5 block text-sm text-slate-500">{deckMeta(deck)}</span>
                      {progress[deck.slug] && <ProgressBar {...progress[deck.slug]} />}
                    </span>
                    <PiCaretRightBold className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

function ProgressBar({ learned, total }: DeckProgress) {
  const label = `${learned} of ${total} learned`;
  return (
    <span
      role="progressbar"
      aria-label={label}
      title={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={learned}
      className="mt-2 block h-1 max-w-48 overflow-hidden rounded-full bg-slate-100"
    >
      <span
        className="block h-full rounded-full bg-blue-600"
        style={{ width: `${total ? (learned / total) * 100 : 0}%` }}
      />
    </span>
  );
}
