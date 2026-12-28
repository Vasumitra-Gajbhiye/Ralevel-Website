import type { RevisionCourse } from "@/lib/course/catalogue";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";

/** Topics with revision notes, by course and chapter. */
export default function RevisionList({ courses }: { courses: readonly RevisionCourse[] }) {
  if (!courses.length) {
    return <p className="rounded-2xl bg-slate-50 p-6 text-slate-600">No revision notes yet. They’ll be listed here by topic. Until then, the full notes are ready to read.</p>;
  }
  return (
    <div className="space-y-14">
      {courses.map((course) => (
        <section key={course.id} aria-labelledby={`course-${course.id}`}>
          <h2 id={`course-${course.id}`} className="study-section">
            {course.title}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{course.detail}</p>
          <div className="mt-6 space-y-8">
            {course.chapters.map((chapter) => (
              <section key={chapter.id} aria-label={`${chapter.id} ${chapter.title}`}>
                <h3 className="mb-3 font-semibold text-slate-900">
                  {chapter.id} {chapter.title}
                </h3>
                <ul className="grid gap-3 md:grid-cols-2">
                  {chapter.topics.map((topic) => (
                    <li key={topic.id}>
                      <Link
                        href={topic.href}
                        className="group flex h-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-sky-300 hover:shadow-sm"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-lg font-semibold leading-snug tracking-tight group-hover:text-sky-800">
                            {topic.id} {topic.title}
                          </span>
                          <span className="mt-1.5 block text-sm leading-relaxed text-slate-600">{topic.sections.join(" · ")}</span>
                        </span>
                        <PiArrowRightBold aria-hidden size={19} className="shrink-0 text-sky-700" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
