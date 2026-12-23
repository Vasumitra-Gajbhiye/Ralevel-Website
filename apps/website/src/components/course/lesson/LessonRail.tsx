"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useSavedSections } from "../useSavedSections";
import { useLessonPosition } from "./LessonPosition";

export type RailProps = {
  course: string;
  topicId: string;
  chapter: string;
  courseTitle: string;
  courseHref: string;
  lessons: { id: string; title: string; href: string }[];
  sections: { id: string; title: string; /** The parts it is divided into, when it has any. */ goals?: { id: string; title: string }[] }[];
};

/** The chapter's lessons, with this lesson's sections opened out. */
export default function LessonRail({
  course,
  topicId,
  chapter,
  courseTitle,
  courseHref,
  lessons,
  sections,
  onChoose,
}: RailProps & { /** Takes over section links, to close a sheet first. */ onChoose?: (section: string) => void }) {
  const { active, part } = useLessonPosition();
  const choose = (id: string) =>
    onChoose &&
    ((event: { preventDefault: () => void }) => {
      event.preventDefault();
      onChoose(id);
    });
  const { saved } = useSavedSections();
  const isSaved = (id: string) => saved?.some((s) => s.course === course && s.topicId === topicId && s.section === id);
  const count = sections.filter((section) => isSaved(section.id)).length;
  return (
    <nav aria-label="Chapter" className="text-sm">
      <p className="mb-2 font-semibold text-slate-900">{chapter}</p>
      <ul>
        {lessons.map((lesson) => (
          <li key={lesson.id}>
            {lesson.id === topicId ? (
              <>
                <p className="flex min-h-11 items-center gap-2 font-medium text-sky-800" aria-current="page">
                  <span className="tabular-nums">{lesson.id}</span> {lesson.title}
                </p>
                {sections.length > 0 && (
                  <ul className="mb-2 border-l border-slate-200">
                    {sections.map((section) => (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          aria-current={active === section.id ? "location" : undefined}
                          onClick={choose(section.id)}
                          className="-ml-px flex min-h-11 items-center justify-between gap-2 border-l-[3px] border-transparent py-1.5 pl-4 pr-1 leading-snug text-slate-600 hover:text-sky-700 aria-[current=location]:border-cyan-500 aria-[current=location]:font-medium aria-[current=location]:text-sky-800"
                        >
                          {section.title}
                          {isSaved(section.id) && (
                            <>
                              <Bookmark aria-hidden size={14} fill="currentColor" className="shrink-0 text-sky-700" />
                              <span className="sr-only">Saved</span>
                            </>
                          )}
                        </a>
                        {/* Only the section being read opens out, so the list stays short. */}
                        {active === section.id && !!section.goals?.length && (
                          <ul aria-label={`Parts of ${section.title}`} className="mb-1 ml-4">
                            {section.goals.map((goal) => (
                              <li key={goal.id}>
                                <a
                                  href={`#${goal.id}`}
                                  aria-current={part === goal.id ? "step" : undefined}
                                  onClick={choose(goal.id)}
                                  className="flex min-h-11 items-center py-1 pl-3 pr-1 text-[13px] leading-snug text-slate-600 hover:text-sky-700 aria-[current=step]:font-medium aria-[current=step]:text-sky-800"
                                >
                                  {goal.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <Link
                href={lesson.href}
                className="flex min-h-11 items-center gap-2 py-1.5 leading-snug text-slate-600 hover:text-sky-700"
              >
                <span className="tabular-nums">{lesson.id}</span> {lesson.title}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 border-t border-slate-200 pt-2">
        {count > 0 && (
          <Link href="/dashboard#saved" className="flex min-h-11 items-center font-medium text-sky-700 hover:underline">
            Saved sections
          </Link>
        )}
        <Link href={courseHref} className="flex min-h-11 items-center font-medium text-sky-700 hover:underline">
          All of {courseTitle}
        </Link>
      </div>
    </nav>
  );
}
