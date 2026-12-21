"use client";

import { Check } from "lucide-react";
import { useReadMarks } from "./useReadMarks";

/** A reversible mark the student sets themselves. Opening a lesson never sets it. */
export default function MarkAsRead({ courseId, topicId }: { courseId: string; topicId: string }) {
  const { marks, toggle, failed } = useReadMarks(courseId);
  const read = !!marks && Object.hasOwn(marks, topicId);
  return (
    <>
      <button
        type="button"
        aria-pressed={read}
        onClick={() => toggle(topicId)}
        className={
          "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold " +
          (read
            ? "border-sky-200 bg-sky-50 text-sky-800"
            : "border-slate-200 text-slate-800 hover:bg-slate-50")
        }
      >
        {read && <Check aria-hidden size={17} />}
        {read ? "Read" : "Mark as read"}
      </button>
      {failed && <p role="status" className="mt-2 text-xs text-slate-600">Your browser is blocking this setting.</p>}
    </>
  );
}
