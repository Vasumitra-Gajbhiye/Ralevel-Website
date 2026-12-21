"use client";

import {
  searchIndex,
  searchStudy,
  type StudyCatalogue,
} from "@/lib/study-catalogue";
import { Command } from "cmdk";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

export default function StudySearch({
  catalogue,
}: {
  catalogue: StudyCatalogue;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const items = useMemo(() => searchIndex(catalogue), [catalogue]);
  const results = useMemo(
    () =>
      query.trim()
        ? searchStudy(items, query)
        : items.filter((i) => i.href.split("/").length === 2),
    [items, query],
  );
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
        <Search size={21} aria-hidden className="shrink-0 text-slate-500" />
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
          className="min-w-0 flex-1 bg-transparent text-base !outline-none placeholder:text-[13px] placeholder:text-slate-500 sm:placeholder:text-[15px]"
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
            <X size={17} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-500 sm:block">
            ⌘ K
          </kbd>
        )}
      </div>
      {open && (
        <Command.List
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full mt-2 max-h-[min(45dvh,360px)] overflow-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          <Command.Empty className="p-4 text-sm text-slate-600">
            No matches. Try a subject or syllabus code.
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
              className="flex cursor-pointer items-center justify-between gap-2 rounded-xl p-3 text-sm data-[selected=true]:bg-sky-50"
            >
              <span>
                <span className="block font-medium">{item.title}</span>
                <span className="text-xs text-slate-600">{item.detail}</span>
              </span>
              <ArrowUpRight size={16} className="shrink-0 text-sky-700" />
            </Command.Item>
          ))}
        </Command.List>
      )}
    </Command>
  );
}
