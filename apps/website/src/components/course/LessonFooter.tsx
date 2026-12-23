import MarkAsRead from "@/components/course/MarkAsRead";
import { formatSubjectLabel } from "@/lib/curriculum-labels";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Lesson = { id: string; title: string; href: string };

/** The end of every lesson: mark it, then go on, even into the next chapter. */
export default function LessonFooter({
  courseId,
  topicId,
  subject,
  flashcards,
  practice,
  previous,
  next,
}: {
  courseId: string;
  topicId: string;
  subject: string;
  /**
   * Links the subject's whole library. Only for older notes. A lesson written
   * for its course leaves it out: no deck is matched to a topic, and the end
   * of a lesson is where a student chooses what to do about that topic. The
   * course page still has it.
   */
  flashcards: boolean;
  /** The lesson's own questions, when there are any. */
  practice?: ReactNode;
  previous?: Lesson;
  next?: Lesson;
}) {
  return (
    <footer className="mt-14 max-w-[42rem] border-t border-slate-200 pt-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {practice}
        <MarkAsRead courseId={courseId} topicId={topicId} />
        {flashcards && (
          <Link
            className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline"
            href={"/flashcards/" + subject}
          >
            All {formatSubjectLabel(subject)} flashcards
          </Link>
        )}
      </div>
      <nav aria-label="Lessons" className="mt-6 grid gap-3 sm:grid-cols-2">
        {[previous, next].map((lesson, isNext) =>
          lesson ? (
            <Link
              key={lesson.id}
              href={lesson.href}
              className={
                "group flex min-h-16 items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 hover:border-sky-300 " +
                (isNext ? "justify-end text-right sm:col-start-2" : "")
              }
            >
              {!isNext && <ArrowLeft aria-hidden size={17} className="shrink-0 text-slate-400 group-hover:text-sky-700" />}
              <span className="min-w-0">
                <span className="block text-sm text-slate-600">{isNext ? "Next lesson" : "Previous lesson"}</span>
                <span className="block break-words font-medium text-slate-900 group-hover:text-sky-700">
                  {lesson.id} {lesson.title}
                </span>
              </span>
              {!!isNext && <ArrowRight aria-hidden size={17} className="shrink-0 text-slate-400 group-hover:text-sky-700" />}
            </Link>
          ) : null,
        )}
      </nav>
    </footer>
  );
}
