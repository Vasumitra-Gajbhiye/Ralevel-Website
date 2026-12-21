"use client";

import { dueDayWording, type NotebookItem } from "@/lib/course/practice/notebook-types";
import type { PracticeSession } from "@/lib/course/practice/session";
import { MISTAKES_HREF } from "@/lib/course/practice/urls";
import { CalendarClock, Check } from "lucide-react";
import Link from "next/link";
import { quiet } from "./Question";
import { useNotebook } from "./useNotebook";

const names = new Intl.ListFormat("en-GB", { type: "conjunction" });
const list = (items: NotebookItem[]) => names.format(items.map((item) => item.title));

/** What this set changed in the mistake notebook, and what comes back when. */
export default function Outcome({ session }: { session: PracticeSession }) {
  const { notebook } = useNotebook(session.course, { detail: true, explicitEdition: session.explicitEdition });
  if (!notebook) return null;
  const answered = session.items.filter((item) => item.attempt && !item.withdrawn);
  const inSet = (item: NotebookItem) => answered.some((i) => i.skill === item.skill);
  const cleared = notebook.items.filter(
    (item) => item.status === "cleared" && item.clearedOn === notebook.today && answered.some((i) => i.review && i.skill === item.skill),
  );
  const back = notebook.items.filter((item) => item.status === "later" && inSet(item));
  if (!cleared.length && !back.length) return null;
  return (
    <section aria-label="Your mistakes" className="mt-4 rounded-2xl border border-slate-200 px-4 py-3 sm:px-5">
      <ul className="space-y-1.5 py-1">
        {cleared.length > 0 && (
          <li className="flex gap-2.5">
            <Check aria-hidden size={18} className="mt-1 shrink-0 text-emerald-700" />
            <span>
              <span className="font-medium text-slate-900">Cleared:</span> {list(cleared)}
            </span>
          </li>
        )}
        {back.length > 0 && (
          <li className="flex gap-2.5">
            <CalendarClock aria-hidden size={18} className="mt-1 shrink-0 text-sky-700" />
            <span>
              <span className="font-medium text-slate-900">New question {dueDayWording(back[0].due, notebook.today)}:</span>{" "}
              {list(back)}
            </span>
          </li>
        )}
      </ul>
      <Link href={MISTAKES_HREF} className={quiet}>
        Review mistakes
      </Link>
    </section>
  );
}
