"use client";

import { StudyFilter } from "@/components/study/Library";
import {
  filterTerms,
  groupByLetter,
  type GlossaryTerm,
} from "@/lib/glossary-filter";
import { useMemo, useState } from "react";

export default function GlossaryList({ terms }: { terms: GlossaryTerm[] }) {
  const [query, setQuery] = useState("");
  const filtering = query.trim().length > 0;
  const shown = useMemo(() => filterTerms(terms, query), [terms, query]);
  const groups = useMemo(() => groupByLetter(shown), [shown]);
  const allLetters = useMemo(() => groupByLetter(terms).map((g) => g.letter), [terms]);

  return (
    <div>
      <div className="max-w-xl">
        <StudyFilter query={query} setQuery={setQuery} placeholder="Search terms and definitions" />
      </div>

      <p role="status" className="mt-3 text-sm text-slate-500">
        {filtering
          ? `${shown.length} of ${terms.length} ${terms.length === 1 ? "term" : "terms"}`
          : `${terms.length} ${terms.length === 1 ? "term" : "terms"}`}
      </p>

      {!filtering && allLetters.length > 1 && (
        <nav aria-label="Jump to letter" className="mt-4 flex flex-wrap gap-x-1 gap-y-1">
          {allLetters.map((letter) => (
            <a
              key={letter}
              href={`#${letter}`}
              className="inline-flex size-11 items-center justify-center rounded-lg text-sm font-semibold text-sky-700 hover:bg-sky-50"
            >
              {letter}
            </a>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <div className="mt-8">
          <p className="font-medium text-slate-900">No matching terms</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 inline-flex min-h-12 items-center rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {groups.map(({ letter, terms: group }) => (
            <section key={letter} id={letter} className="scroll-mt-24">
              <h2 className="mb-2 text-2xl font-semibold text-slate-900">{letter}</h2>
              <dl className="divide-y divide-slate-100 border-t border-slate-200">
                {group.map((t) => (
                  <div key={t.slug} className="py-4">
                    <dt className="font-semibold text-slate-900">{t.term}</dt>
                    <dd className="mt-1 leading-relaxed text-slate-600">{t.definition}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
