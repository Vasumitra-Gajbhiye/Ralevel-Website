"use client";

import { StudyFilter, Choice } from "@/components/study/Library";
import { SubjectIcon, useSaved } from "@/components/study/SubjectGrid";
import type { LibraryDeck } from "@/lib/data/study";
import { matchesStudyQuery } from "@/lib/study-catalogue";
import { plural } from "@/lib/flashcards/browse";
import {
  PiArrowRightBold,
  PiBookmarkSimple,
  PiBookmarkSimpleFill,
  PiCardsThree,
  PiPlayFill,
} from "react-icons/pi";
import Link from "next/link";
import { useState } from "react";

export default function DeckLibrary({ decks }: { decks: LibraryDeck[] }) {
  const [query, setQuery] = useState("");
  const [board, setBoard] = useState("");
  const [subject, setSubject] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const { saved, toggle, failed } = useSaved("ralevel.savedDecks");
  const subjects = [...new Set(decks.map((d) => d.name))].sort();
  const boards = [...new Set(decks.map((d) => d.board).filter(Boolean))].sort();
  const visible = decks.filter(
    (d) =>
      (!onlySaved || saved.includes(d.href)) &&
      (!subject || d.name === subject) &&
      (!board || d.board === board) &&
      matchesStudyQuery([d.title, d.detail, d.keywords].join(" "), query),
  );
  function reset() {
    setBoard("");
    setQuery("");
    setSubject("");
    setOnlySaved(false);
  }
  return (
    <section aria-label="Deck library" className="mt-9">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <h2 className="study-section">Deck library</h2>
        <div
          role="group"
          aria-label="Filter decks"
          className="flex rounded-xl bg-slate-100 p-1 text-sm font-medium text-slate-600"
        >
          {["All decks", "Saved"].map((name, i) => (
            <button
              key={name}
              aria-pressed={onlySaved === Boolean(i)}
              onClick={() => setOnlySaved(Boolean(i))}
              className="flex min-h-10 items-center gap-2 rounded-lg px-4 aria-pressed:bg-white aria-pressed:text-sky-800 aria-pressed:shadow-sm"
            >
              {i === 1 && <PiBookmarkSimple aria-hidden size={15} />}
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="my-5 flex flex-col gap-3 sm:flex-row">
        <StudyFilter
          query={query}
          setQuery={setQuery}
          placeholder="Search decks, topics or subjects"
        />
        {subjects.length > 1 && (
          <Choice
            label="subject"
            value={subject}
            onChange={setSubject}
            options={subjects}
          />
        )}
        {boards.length > 1 && (
          <Choice
            label="board"
            value={board}
            onChange={setBoard}
            options={boards}
          />
        )}
      </div>
      {failed && (
        <p role="status" className="mb-3 text-sm text-slate-600">
          Bookmarks can’t be stored in this browser.
        </p>
      )}
      {!visible.length && (
        <div
          role="status"
          className="rounded-2xl bg-slate-50 p-8 text-center text-sm text-slate-600"
        >
          {onlySaved && !decks.some((d) => saved.includes(d.href))
            ? "Bookmark a deck to find it here on this device."
            : "No decks match your filters."}
          <button
            className="ml-2 min-h-11 font-medium text-sky-700 underline"
            onClick={reset}
          >
            Show all decks
          </button>
        </div>
      )}
      <ul className="space-y-3">
        {visible.map((deck) => {
          const marked = saved.includes(deck.href);
          return (
            <li
              key={deck.href}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-sky-300 hover:shadow-sm sm:gap-5 sm:p-5"
            >
              <div className="flex min-w-0 basis-full items-center gap-4 sm:flex-1">
                <SubjectIcon slug={deck.subject} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap gap-x-2 text-xs font-medium text-slate-500">
                    <Link
                      className="text-sky-700 hover:underline"
                      href={"/flashcards/" + deck.subject}
                    >
                      {deck.name}
                    </Link>
                    {[deck.board, deck.level].filter(Boolean).join(" · ")}
                  </div>
                  <Link
                    href={deck.href}
                    className="group inline break-words font-semibold tracking-tight text-slate-900 hover:text-sky-700 sm:text-lg"
                  >
                    {deck.title}
                    <PiArrowRightBold
                      size={16}
                      className="ml-1 inline text-slate-400 group-hover:text-sky-700"
                      aria-hidden
                    />
                  </Link>
                </div>
              </div>
              <span className="flex items-center gap-2 text-sm text-slate-500">
                <PiCardsThree size={16} aria-hidden />
                {plural(deck.cardCount, "card")}
              </span>
              <div className="ml-auto flex items-center gap-2">
                <button
                  aria-label={(marked ? "Unsave " : "Save ") + deck.title}
                  title={
                    marked
                      ? "Remove from saved decks"
                      : "Save deck on this device"
                  }
                  className="grid size-11 place-items-center rounded-xl text-slate-500 hover:bg-sky-50 hover:text-sky-700 aria-pressed:text-sky-700"
                  aria-pressed={marked}
                  onClick={() => toggle(deck.href)}
                >
                  {marked ? (
                    <PiBookmarkSimpleFill aria-hidden size={19} />
                  ) : (
                    <PiBookmarkSimple aria-hidden size={19} />
                  )}
                </button>
                <Link
                  href={deck.href + "/study"}
                  className="flex min-h-11 items-center gap-2 rounded-xl bg-sky-50 px-4 text-sm font-medium text-sky-800 transition hover:bg-sky-100"
                >
                  <PiPlayFill aria-hidden size={14} />
                  Study
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
