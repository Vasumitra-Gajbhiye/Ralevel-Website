"use client";

import { PiBookmarkSimple, PiBookmarkSimpleFill } from "react-icons/pi";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useStudy } from "@/components/study/StudyAccount";
import { rememberTarget } from "@/lib/course/saved";
import { useSavedSections } from "./useSavedSections";

/** Saves a lesson page, or a section of quick revision. Tapping again removes it. */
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
  const router = useRouter();
  const saved = isSaved(course, topicId, section);
  const label = "Save " + sectionTitle;
  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        title={saved ? "Remove from saved sections" : owner ? "Save this" : "Save in this browser"}
        onClick={() => {
          const ok = toggle({ course, topicId, section, revision, title: sectionTitle, lesson: lessonTitle });
          if (!ok) return;
          if (saved) toast("Removed from your saved sections.");
          else toast.success(owner ? "Saved. Find it on your dashboard." : "Saved in this browser. Find it on your dashboard.", {
              action: {
                label: "Open",
                onClick: () => {
                  // So the dashboard shows this row, however many are saved.
                  rememberTarget(owner, { course, topicId, section });
                  router.push("/dashboard#saved");
                },
              },
            });
        }}
        className={
          "grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sky-50 hover:text-sky-700 " +
          (saved ? "text-sky-700" : "text-slate-400")
        }
      >
        {saved ? (
          <PiBookmarkSimpleFill size={19} aria-hidden />
        ) : (
          <PiBookmarkSimple size={19} aria-hidden />
        )}
      </button>
      {failed && <span role="alert" className="text-xs text-slate-600">Your browser is blocking saved sections.</span>}
    </>
  );
}
