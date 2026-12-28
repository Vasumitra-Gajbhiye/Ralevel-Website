"use client";

import {
  searchIndex,
  searchStudy,
  type StudyCatalogue,
  type StudyLink,
} from "@/lib/study-catalogue";
import { useRecentStudy } from "./ResumeStudy";
import { useSaved } from "./SubjectGrid";
import { Command } from "cmdk";
import { PiArrowRightBold, PiMagnifyingGlassBold, PiXBold } from "react-icons/pi";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

function unique(links: StudyLink[]) {
  const seen = new Set<string>();
  return links.filter((l) => !seen.has(l.href) && !!seen.add(l.href));
}

export default function StudySearch({
  catalogue,
}: {
  catalogue: StudyCatalogue;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const list = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState("");
  const { last } = useRecentStudy();
  const { saved } = useSaved();
  const items = useMemo(() => searchIndex(catalogue), [catalogue]);
  const results = useMemo(() => {
    if (query.trim()) return unique(searchStudy(items, query));
    // Empty query: recent page, pinned courses, then the general links.
    const recent: StudyLink[] = last
      ? [{ title: last.title, detail: "Recently opened", href: last.path }]
      : [];
    const pinned = saved.flatMap((slug) =>
      catalogue.courses.filter((c) => c.subject === slug),
    );
    const general = items.filter((i) => i.href.split("/").length === 2);
    return unique([...recent, ...pinned, ...general]);
  }, [items, query, last, saved, catalogue.courses]);
  // New results: highlight the first and scroll back to the top.
  useEffect(() => {
    setActive(results[0]?.href ?? "");
    // cmdk first scrolls to the item that was highlighted before, so wait for that.
    const frame = requestAnimationFrame(() => list.current?.scrollTo?.({ top: 0 }));
    return () => cancelAnimationFrame(frame);
  }, [results]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return (
    <Command
      label="Search study material"
      shouldFilter={false}
      loop
      value={active}
      onValueChange={setActive}
      className="relative z-20 w-full text-slate-900"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          input.current?.blur();
        }
      }}
    >
      <div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm focus-within:ring-4 focus-within:ring-cyan-300/60">
        <PiMagnifyingGlassBold size={21} aria-hidden className="shrink-0 text-slate-500" />
        <Command.Input
          ref={input}
          value={query}
          onValueChange={(v) => {
            setQuery(v);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          aria-expanded={open}
          placeholder="Subject, topic or code"
          className="min-w-0 flex-1 self-stretch bg-transparent text-base !outline-none placeholder:text-[13px] placeholder:text-slate-500 sm:placeholder:text-[15px]"
        />
        {query ? (
          <button
            aria-label="Clear search"
            className="p-2"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
          >
            <PiXBold aria-hidden size={17} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-500 sm:block">
            ⌘ K
          </kbd>
        )}
      </div>
      {open && (
        <Command.List
          ref={list}
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full mt-2 max-h-[min(45dvh,360px)] overflow-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          <Command.Empty className="p-4 text-sm text-slate-600">
            No matches. Try a topic such as “equations of motion”, or a syllabus code.
          </Command.Empty>
          {results.map((item) => (
            <Command.Item
              key={item.href}
              value={item.href}
              onSelect={() => {
                setOpen(false);
                input.current?.blur();
                router.push(item.href);
              }}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl p-3 text-sm data-[selected=true]:bg-sky-50"
            >
              <span className="min-w-0">
                <span className="block break-words font-medium">
                  {item.title}
                </span>
                {item.purpose && <span className="block break-words text-slate-700">{item.purpose}</span>}
                <span className="block break-words text-xs text-slate-600">
                  {item.detail}
                </span>
              </span>
              <PiArrowRightBold aria-hidden size={16} className="shrink-0 text-sky-700" />
            </Command.Item>
          ))}
        </Command.List>
      )}
    </Command>
  );
}
