"use client";

import type { ResolvedSaved, SavedSection } from "@/lib/course/saved";
import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const SHOWN = 3;

/** Sections saved on this device, with the lesson each one is in. */
export default function SavedSections({
  items,
  onRemove,
  id,
}: {
  items: ResolvedSaved[];
  onRemove: (item: SavedSection) => void;
  id?: string;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, SHOWN);
  return (
    <div id={id} className="basis-full scroll-mt-24">
      <h3 className="text-sm font-semibold text-slate-600">Saved sections</h3>
      <ul>
        {shown.map(({ item, title, lesson, href, removed }) => (
          <li key={[item.course, item.topicId, item.section].join("|")} className="flex items-center gap-1">
            <Link href={href} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center py-1 text-sm hover:text-sky-700">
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
              <X aria-hidden size={17} />
            </button>
          </li>
        ))}
      </ul>
      {items.length > SHOWN && (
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
