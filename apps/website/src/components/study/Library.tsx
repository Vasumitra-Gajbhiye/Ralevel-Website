"use client";
import {
  filterSubjects,
  matchesStudyQuery,
  type StudySubject,
  type StudyLink,
} from "@/lib/study-catalogue";
import { ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import SubjectGrid from "./SubjectGrid";

export function LinkList({ items }: { items: StudyLink[] }) {
  return (
    <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            prefetch={false}
            href={item.href}
            className="flex items-center justify-between gap-3 rounded-xl p-4 hover:bg-sky-50 sm:px-6"
          >
            <span>
              <span className="block font-medium text-slate-900">
                {item.title}
              </span>
              <span className="text-sm text-slate-500">{item.detail}</span>
            </span>
            <ArrowUpRight
              size={17}
              className="shrink-0 text-sky-700"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function StudyFilter({
  query,
  setQuery,
  placeholder,
}: {
  query: string;
  setQuery: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block flex-1">
      <Search
        size={19}
        className="absolute left-4 top-3.5 text-slate-500"
        aria-hidden
      />
      <input
        type="search"
        aria-label={placeholder}
        className="study-input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-12 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 sm:min-w-36"
    >
      <option value="">All {label}s</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

export function LinkBrowser({
  items,
  label,
}: {
  items: StudyLink[];
  label: string;
}) {
  const [query, setQuery] = useState("");
  const results = items.filter((i) =>
    matchesStudyQuery([i.title, i.detail, i.keywords].join(" "), query),
  );
  return (
    <div className="space-y-5">
      <StudyFilter query={query} setQuery={setQuery} placeholder={label} />
      {results.length ? (
        <LinkList items={results} />
      ) : (
        <p role="status">No matches. Try a shorter search.</p>
      )}
    </div>
  );
}

export default function Library({
  subjects,
  mode = "resources",
  priority = [],
  topics = [],
}: {
  subjects: StudySubject[];
  mode?: "resources" | "notes" | "papers";
  priority?: string[];
  topics?: StudyLink[];
}) {
  const [query, setQuery] = useState("");
  const [board, setBoard] = useState("");
  const [year, setYear] = useState("");
  const papers = mode === "papers";
  const pool = subjects.filter((s) =>
    papers ? s.papers.length : mode === "notes" ? s.notes : true,
  );
  const all = pool.flatMap((s) => s.papers);
  const results = filterSubjects(pool, query, board, year);
  const lessons = topics.filter((t) =>
    matchesStudyQuery([t.title, t.detail, t.keywords].join(" "), query),
  );
  const params = new URLSearchParams();
  if (board) params.set("board", board);
  if (year) params.set("year", year);
  const section = mode === "resources" ? "" : "#" + mode;
  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <StudyFilter
          query={query}
          setQuery={setQuery}
          placeholder={
            topics.length
              ? "Search subjects, codes or topics"
              : "Search subjects or syllabus codes"
          }
        />
        {papers && (
          <div className="grid grid-cols-2 gap-3">
            <Choice
              label="board"
              options={[...new Set(all.map((p) => p.board))].sort()}
              value={board}
              onChange={setBoard}
            />
            <Choice
              label="year"
              options={[...new Set(all.map((p) => p.year))].sort().reverse()}
              value={year}
              onChange={setYear}
            />
          </div>
        )}
      </div>
      {results.length > 0 && (
        <SubjectGrid
          subjects={results}
          priority={priority}
          section={section}
          params={params.size ? "?" + params : ""}
        />
      )}
      {lessons.length > 0 && (
        <section className="mt-10">
          <h2 className="study-section mb-4">Topic notes</h2>
          <LinkList items={lessons} />
        </section>
      )}
      {!results.length && !lessons.length && (
        <p role="status" className="rounded-2xl bg-slate-50 p-6 text-slate-600">
          No matching resources.{" "}
          <button
            className="font-medium text-sky-700 underline"
            onClick={() => {
              setQuery("");
              setBoard("");
              setYear("");
            }}
          >
            Clear filters
          </button>
        </p>
      )}
    </>
  );
}
