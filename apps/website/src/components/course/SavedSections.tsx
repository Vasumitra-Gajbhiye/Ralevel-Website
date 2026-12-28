"use client";

import { keepInView } from "@/lib/course/practice/keep-in-view";
import { SAVED_SHOWN, type ResolvedSaved, type SavedSection } from "@/lib/course/saved";
import { PiXBold } from "react-icons/pi";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** A row to bring into view once, after the list has been drawn. */
export type RevealRow = {
  row: number;
  /** False when the student has already moved the page themselves: the row is still opened out, but the page stays put. */
  scroll: boolean;
  onDone: () => void;
};

/** Sections a student saved, with the lesson each one is in. */
export default function SavedSections({
  items,
  onRemove,
  id,
  reveal,
}: {
  items: ResolvedSaved[];
  onRemove: (item: SavedSection) => void;
  id?: string;
  reveal?: RevealRow | null;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, SAVED_SHOWN);
  const box = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const settling = useRef<(() => void) | null>(null);
  const wanted = reveal?.row;
  const needsAll = wanted !== undefined && wanted >= SAVED_SHOWN && !all;

  useEffect(() => {
    if (!reveal) return;
    // Only a row that is really past the first few opens the whole list.
    if (needsAll) return setAll(true);
    const row = rows.current[reveal.row];
    // The heading comes too when the row is one of the first, so the list reads from its top.
    const target = reveal.row < SAVED_SHOWN ? box.current : row;
    const frame = requestAnimationFrame(() => {
      if (target && reveal.scroll) {
        target.scrollIntoView({ block: "start", behavior: "auto" });
        // The panels above are still filling in. If they push the list down, it is put back, until the page is touched.
        settling.current?.();
        settling.current = keepInView(
          {
            top: () => target.getBoundingClientRect().top,
            want: () => parseFloat(getComputedStyle(target).scrollMarginTop) || 0,
            scroll: () => target.scrollIntoView({ block: "start", behavior: "auto" }),
          },
          window,
        );
      }
      row?.querySelector("a")?.focus({ preventScroll: true });
      reveal.onDone();
    });
    return () => cancelAnimationFrame(frame);
    // `reveal` is a new object for each request, and is cleared by onDone, so this runs once for each.
  }, [reveal, needsAll]);
  // Clearing the request must not stop the list being held in place: only leaving the page does.
  useEffect(() => () => settling.current?.(), []);

  return (
    <div ref={box} id={id} className="basis-full scroll-mt-24">
      <h3 className="text-sm font-semibold text-slate-600">Saved sections</h3>
      <ul>
        {shown.map(({ item, title, lesson, href, removed }, index) => (
          <li
            key={[item.course, item.topicId, item.section].join("|")}
            ref={(element) => {
              rows.current[index] = element;
            }}
            className="flex scroll-mt-28 items-center gap-1"
          >
            <Link href={href} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg py-1 text-sm hover:text-sky-700">
              {removed ? (
                <span>
                  {title} · This section has changed. Open the lesson.
                </span>
              ) : (
                <>
                  <span className="break-words font-medium">{title}</span>
                  <span className="break-words text-xs text-slate-500">{lesson}</span>
                </>
              )}
            </Link>
            <button
              type="button"
              onClick={() => onRemove(item)}
              aria-label={"Remove " + title}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-sky-50 hover:text-sky-700"
            >
              <PiXBold aria-hidden size={17} />
            </button>
          </li>
        ))}
      </ul>
      {items.length > SAVED_SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="min-h-11 rounded-lg text-sm font-medium text-sky-700 hover:underline"
        >
          {all ? "Show fewer" : "Show all"}
        </button>
      )}
    </div>
  );
}
