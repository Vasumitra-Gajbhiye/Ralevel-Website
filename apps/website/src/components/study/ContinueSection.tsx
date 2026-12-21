import type { OverviewDeck } from "@/lib/flashcards/stats";
import Link from "next/link";

/** The last few decks studied, each straight into its study page. */
export default function ContinueSection({ decks }: { decks: OverviewDeck[] }) {
  return (
    <section aria-labelledby="continue">
      <h2 id="continue" className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Continue
      </h2>
      <ul className="mt-3 divide-y divide-slate-100 border-y border-slate-100">
        {decks.map((deck) => (
          <li key={`${deck.subject}/${deck.slug}`}>
            <Link
              href={`/flashcards/${deck.subject}/${deck.slug}/study`}
              className="flex items-center justify-between gap-4 py-3 hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-900">{deck.title}</span>
                <span className="block text-sm text-slate-500">{deck.subjectName}</span>
              </span>
              <span className="shrink-0 text-sm text-slate-600">
                {deck.learned} of {deck.total} learned
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
