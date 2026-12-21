"use client";

import { Bookmark } from "lucide-react";
import { useState } from "react";
import { useStudy } from "@/components/study/StudyAccount";
import { useSavedSections } from "./useSavedSections";

/** Saves a lesson section. Tapping again removes it. */
export default function SaveSection({
  course,
  topicId,
  section,
  sectionTitle,
  lessonTitle,
  revision,
}: {
  course: string;
  topicId: string;
  section: string;
  sectionTitle: string;
  /** "2.1 Equations of motion" */
  lessonTitle: string;
  revision: number;
}) {
  const { owner } = useStudy();
  const { isSaved, toggle, failed } = useSavedSections();
  const [message, setMessage] = useState("");
  const saved = isSaved(course, topicId, section);
  const label = "Save " + sectionTitle;
  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        title={saved ? "Remove from saved sections" : owner ? "Save this section" : "Save on this device"}
        onClick={() => {
          const ok = toggle({ course, topicId, section, revision, title: sectionTitle, lesson: lessonTitle });
          setMessage(ok ? (saved ? "Removed." : owner ? "Saved." : "Saved on this device.") : "");
        }}
        className={
          "grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sky-50 hover:text-sky-700 " +
          (saved ? "text-sky-700" : "text-slate-400")
        }
      >
        <Bookmark size={19} fill={saved ? "currentColor" : "none"} aria-hidden />
      </button>
      <span role="status" className="sr-only">
        {message}
      </span>
      {failed && <span role="alert" className="text-xs text-slate-600">Your browser is blocking saved sections.</span>}
    </>
  );
}
