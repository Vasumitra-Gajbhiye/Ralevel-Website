"use client";

import SubjectCard from "@/components/resources/SubjectCard";
import { plural } from "@/lib/flashcards/browse";
import type { ResourceSubjectSummary } from "@/types/resources2";
import { Search } from "lucide-react";
import { useState } from "react";

export default function SubjectPicker({
  subjects,
}: {
  subjects: (ResourceSubjectSummary & { decks: number })[];
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = subjects.filter((s) => s.subject.toLowerCase().includes(q));

  return (
    <>
      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search subjects"
          aria-label="Search subjects"
          className="h-12 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>
      {shown.length > 0 ? (
        <ul className="mt-14 flex w-full max-w-5xl flex-wrap justify-center gap-4">
          {shown.map((subject) => (
            <SubjectCard
              key={subject.slug}
              subject={subject}
              basePath="/flashcards"
              detail={plural(subject.decks, "deck")}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-14 text-slate-500">No flashcards for “{query.trim()}” yet.</p>
      )}
    </>
  );
}
