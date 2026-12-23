import { formatSubjectLabel } from "@/lib/curriculum-labels";
import Link from "next/link";
import DoneNext from "./DoneNext";

type Lesson = { id: string; title: string; href: string };
const named = (lesson?: Lesson) => lesson && { title: `${lesson.id} ${lesson.title}`, href: lesson.href };

/** The end of older notes: tick the topic off, then go on, even into the next chapter. */
export default function LessonFooter({
  courseId,
  topicId,
  subject,
  flashcards,
  previous,
  next,
}: {
  courseId: string;
  topicId: string;
  subject: string;
  /** Links the subject's whole library. Only older notes have it: no deck is matched to a topic. */
  flashcards: boolean;
  previous?: Lesson;
  next?: Lesson;
}) {
  return (
    <footer className="mt-14 border-t border-slate-200 pt-8">
      <DoneNext courseId={courseId} topicId={topicId} previous={named(previous)} next={named(next)} />
      {flashcards && (
        <Link className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline" href={"/flashcards/" + subject}>
          All {formatSubjectLabel(subject)} flashcards
        </Link>
      )}
    </footer>
  );
}
