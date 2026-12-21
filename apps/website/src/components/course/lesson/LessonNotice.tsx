"use client";

import { useLessonPosition } from "./LessonPosition";

/** One quiet line at the top: pick up where you stopped, or a section that has gone. */
export default function LessonNotice() {
  const { resume, missing, active } = useLessonPosition();
  if (missing)
    return (
      <p role="status" className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-base text-slate-700">
        That section has moved or been removed. This is the whole lesson.
      </p>
    );
  if (!resume || active) return null;
  return (
    <p className="mt-2 text-base">
      <a href={`#${resume.id}`} className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
        Continue from {resume.title}
      </a>
    </p>
  );
}
