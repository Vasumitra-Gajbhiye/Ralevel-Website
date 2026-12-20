import type { HeldDeck } from "@/lib/flashcards/agent/submit";
import Link from "next/link";

/** Decks Duet can't move on until a person does something. Hidden when there are none. */
export default function HeldDecks({ decks }: { decks: HeldDeck[] }) {
  if (decks.length === 0) return null;
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-semibold text-slate-900">Held decks</h2>
        <p className="mt-1 text-sm text-slate-500">
          Duet leaves these to you. Fix the deck and it carries on.
        </p>
      </div>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {decks.map((deck) => (
          <li key={deck.id} className="px-4 py-3">
            <Link
              href={`/admin/flashcards/${deck.id}`}
              className="font-medium text-slate-900 underline-offset-2 hover:underline"
            >
              {deck.title}
            </Link>
            <p className="mt-0.5 text-xs text-slate-500">{deck.subjectName}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-600">{deck.reason}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
