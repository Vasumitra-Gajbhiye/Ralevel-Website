import { countOf, type Notebook } from "@/lib/course/practice/notebook-types";
import { MISTAKES_HREF } from "@/lib/course/practice/urls";
import { PiCaretRightBold } from "react-icons/pi";
import Link from "next/link";

/** Fewer answers than this say too little to show how many were right. */
const ENOUGH = 10;

/** What a student has done in one course. Reading and answering are separate things. */
export default function SubjectEvidence({
  read,
  lessons,
  notebook,
  title,
}: {
  read: number;
  lessons: number;
  notebook: Notebook | null;
  /** Names the subject when it isn't in the student's list. */
  title?: string;
}) {
  const { answered, right } = notebook?.evidence ?? { answered: 0, right: 0 };
  const waiting = countOf(notebook, "due", "later");
  const parts = [
    lessons > 0 && read > 0 && `${read} of ${lessons} ${lessons === 1 ? "lesson" : "lessons"} done`,
    answered > 0 &&
      `${answered} practice ${answered === 1 ? "question" : "questions"} answered${answered >= ENOUGH ? `, ${right} right first time` : ""}`,
  ].filter(Boolean);
  if (!parts.length && !waiting) return null;
  return (
    <div
      className={
        "flex basis-full flex-wrap items-center gap-x-4 text-sm text-slate-600" +
        (title ? " rounded-2xl border border-slate-200 px-5 py-3" : "")
      }
    >
      {title && <h3 className="basis-full font-semibold tracking-tight text-slate-900">{title}</h3>}
      {parts.length > 0 && <p className="py-1">{parts.join(" · ")}</p>}
      {waiting > 0 && (
        <Link href={MISTAKES_HREF} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-sky-700 hover:underline">
          Review mistakes
          <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-cyan-950">
            {waiting}
            <span className="sr-only"> to check again</span>
          </span>
          <PiCaretRightBold aria-hidden size={16} />
        </Link>
      )}
    </div>
  );
}
