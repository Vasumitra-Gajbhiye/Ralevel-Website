"use client";

import { PiClockCounterClockwise, PiXBold } from "react-icons/pi";
import { useStudy } from "./StudyAccount";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Owner } from "@/lib/study/owner";
import { useEffect, useState } from "react";
import {
  forgetReading,
  latestReading,
  loadReadings,
  READING_EVENT,
  readingLabel,
} from "@/lib/course/reading";

const key = "ralevel.lastOpened";

// Only the current tab remembers the last public page. No ratings or account data.
// Lessons keep their place on the device, and in an account: see RememberLesson.
export function RememberStudy({ title }: { title: string }) {
  const path = usePathname();
  useEffect(() => {
    function remember() {
      try {
        const params = new URLSearchParams();
        const search = new URLSearchParams(window.location.search);
        const section = path.startsWith("/resources/")
          ? window.location.hash
          : "";
        if (section === "#papers") {
          for (const field of ["board", "year"]) {
            const value = search.get(field);
            if (value) params.set(field, value);
          }
        }
        const label =
          section === "#papers"
            ? "past papers"
            : section === "#notes"
              ? "notes"
              : "";
        sessionStorage.setItem(
          key,
          JSON.stringify({
            title: label ? title.replace(/resources$/, label) : title,
            path: path + (params.size ? "?" + params : "") + section,
            at: Date.now(),
          }),
        );
      } catch {
        /* Storage can be unavailable in private browsing. */
      }
    }
    remember();
    window.addEventListener("hashchange", remember);
    return () => window.removeEventListener("hashchange", remember);
  }, [path, title]);
  return null;
}

export function useRecentStudy() {
  const [last, setLast] = useState<Recent | null>(null);
  const { owner, ready } = useStudy();
  useEffect(() => {
    if (!ready) return;
    const read = () => setLast(recent(owner));
    read();
    window.addEventListener(READING_EVENT, read);
    return () => window.removeEventListener(READING_EVENT, read);
  }, [owner, ready]);
  return { last, setLast };
}

type Recent = { title: string; path: string };

/** The last page opened in this tab, other than lessons, which keep their own place. */
export function recentPage(): (Recent & { at?: number }) | null {
  try {
    const item = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      typeof item?.title === "string" &&
      typeof item.path === "string" &&
      /^\/(learn|resources|flashcards)\/[\w/-]+(?:\?[\w%&=+.-]+)?(?:#[\w-]+)?$/.test(
        item.path,
      )
    )
      return item;
  } catch {
    /* Browsing works without session storage. */
  }
  return null;
}

/** The last page or lesson opened, whichever is newer. */
function recent(owner: Owner): Recent | null {
  const lesson = latestReading(loadReadings(owner));
  const page = recentPage();
  if (page && !(lesson && lesson.at > (Number(page.at) || 0))) return page;
  return lesson && { title: readingLabel(lesson), path: lesson.path };
}

export default function ResumeStudy() {
  const { last, setLast } = useRecentStudy();
  const { owner } = useStudy();
  if (!last) return null;
  return (
    <div className="mt-5 flex items-center gap-3 rounded-xl bg-sky-50 pl-4 pr-1 text-sm text-sky-800">
      <PiClockCounterClockwise size={17} className="shrink-0" aria-hidden />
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
          forgetReading(owner, last.path);
          try {
            sessionStorage.removeItem(key);
          } catch {
            /* Already hidden. */
          }
        }}
      >
        <PiXBold aria-hidden size={17} />
      </button>
    </div>
  );
}
