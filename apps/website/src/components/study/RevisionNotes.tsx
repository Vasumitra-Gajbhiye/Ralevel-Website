import LessonLinks from "@/components/course/lesson/LessonLinks";
import type { RevisionCourse } from "@/lib/course/catalogue";
import RevisionList from "./RevisionList";

/** The whole /revision-notes page. */
export default function RevisionNotes({ courses }: { courses: readonly RevisionCourse[] }) {
  return (
    <div className="study-wrap pb-20 pt-10 text-slate-900 sm:pt-12">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="study-title">Revision notes</h1>
          <p className="mt-3 text-slate-600">One short page for each topic, for going over what you’ve already learnt.</p>
        </div>
        <LessonLinks name="More notes" className="" links={[{ label: "Full notes", href: "/notes" }]} />
      </div>
      <RevisionList courses={courses} />
    </div>
  );
}
