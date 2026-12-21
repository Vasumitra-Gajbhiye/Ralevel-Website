"use client";

import { History, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const key = "ralevel.lastOpened";

// Only the current tab remembers the last public page. No ratings or account data.
export function RememberStudy({ title }: { title: string }) {
  const path = usePathname();
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ title, path }));
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
  }, [path, title]);
  return null;
}

export default function ResumeStudy() {
  const [last, setLast] = useState<{ title: string; path: string } | null>(
    null,
  );
  useEffect(() => {
    try {
      const item = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (
        typeof item?.title === "string" &&
        typeof item.path === "string" &&
        /^\/(learn|resources|flashcards)\/[\w/-]+$/.test(item.path)
      )
        setLast(item);
    } catch {
      /* Browsing works without session storage. */
    }
  }, []);
  if (!last) return null;
  return (
    <div className="mt-5 flex items-center gap-3 rounded-xl bg-sky-50 pl-4 pr-1 text-sm text-sky-800">
      <History size={17} className="shrink-0" aria-hidden />
      <Link
        className="min-w-0 flex-1 truncate py-3 hover:underline"
        href={last.path}
      >
        Recently opened ·{" "}
        <strong className="font-semibold">{last.title}</strong>
      </Link>
      <button
        aria-label="Clear recently opened"
        className="grid size-11 shrink-0 place-items-center"
        onClick={() => {
          setLast(null);
          try {
            sessionStorage.removeItem(key);
          } catch {
            /* Already hidden. */
          }
        }}
      >
        <X size={17} />
      </button>
    </div>
  );
}
