"use client";

import { usePathways } from "@/components/course/useReading";
import PersonalArea from "@/components/personal/PersonalArea";
import { usePersonal } from "@/components/personal/usePersonal";
import { savePathway } from "@/lib/course/reading";
import { yearsLabel } from "@/lib/course/ids";
import type { CourseSummary } from "@/lib/course/view";
import type { StudentCourses } from "@/lib/student-courses";
import { filterSubjects, searchStudy, type StudyLink, type StudySubject } from "@/lib/study-catalogue";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { LinkList, StudyFilter } from "./Library";
import SubjectGrid, { SubjectIcon } from "./SubjectGrid";

const LIMIT = 8;

function CourseRow({ slug, title, detail, note, href, children }: {
  slug: string;
  title: string;
  detail: string;
  note?: string;
  href?: string;
  children?: ReactNode;
}) {
  const body = (
    <>
      <SubjectIcon slug={slug} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-lg font-semibold tracking-tight">{title}</span>
        <span className="block text-sm text-slate-600">{detail}</span>
        {note && <span className="mt-1 block text-sm text-slate-600">{note}</span>}
      </span>
    </>
  );
  const box = "rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";
  return (
    <li>
      {href ? (
        <Link
          href={href}
          className={`${box} group flex items-center gap-4 transition hover:border-sky-300 hover:shadow-sm`}
        >
          {body}
          <PiArrowRightBold aria-hidden size={19} className="shrink-0 text-sky-700" />
        </Link>
      ) : (
        <div className={`${box} flex flex-wrap items-center gap-4`}>
          <div className="flex min-w-0 flex-1 basis-56 items-center gap-4">{body}</div>
          {children}
        </div>
      )}
    </li>
  );
}

const courseDetail = (course: CourseSummary, level: string) =>
  [course.boardLabel, level, course.years && `Exams in ${yearsLabel(course.years)}`].filter(Boolean).join(" · ");

/** Says when the address changes. On its own, so the rest of the page can be built before anyone asks for it. */
function OnAddress({ then }: { then: () => void }) {
  const params = useSearchParams();
  useEffect(then, [params, then]);
  return null;
}

/** Courses first, then one search and the community library for every subject. */
export default function NotesDirectory({
  courses,
  subjects,
  links,
}: {
  courses: CourseSummary[];
  subjects: StudySubject[];
  links: StudyLink[];
}) {
  // The signed-in student's own courses go first.
  const { phase, data: own } = usePersonal<StudentCourses>("/api/me/subjects", { keep: true });
  const library = own?.library ?? [];
  const matched = (own?.courses ?? []).flatMap(({ course: href, ...mine }) => {
    const course = courses.find((c) => c.href === href);
    return course ? [{ ...mine, course }] : [];
  });
  const [query, setQueryState] = useState("");
  const [all, setAll] = useState(false);
  const pathways = usePathways(courses.map((c) => c.id));

  // A link or Back can change the address while this page stays open. Read the
  // address itself, which is never behind what was typed.
  const readAddress = useCallback(() => setQueryState(new URLSearchParams(window.location.search).get("q") ?? ""), []);

  // Kept in the address, so Back returns to the same results.
  function setQuery(value: string) {
    setQueryState(value);
    setAll(false);
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  const others = courses.filter((c) => !matched.some((m) => m.course.href === c.href));
  const lessons = searchStudy(links, query);
  const shown = all ? lessons : lessons.slice(0, LIMIT);
  const results = filterSubjects(subjects, query);
  return (
    <PersonalArea phase={phase}>
      <Suspense fallback={null}>
        <OnAddress then={readAddress} />
      </Suspense>
      {(matched.length > 0 || library.length > 0) && (
        <section aria-labelledby="your-courses" className="mb-10">
          <h2 id="your-courses" className="study-section mb-4">
            Your courses
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {matched.map(({ course, href, levelLabel, otherYear }) => (
              <CourseRow
                key={course.href}
                slug={course.subject}
                title={course.title}
                detail={courseDetail(course, levelLabel)}
                note={
                  otherYear
                    ? `Your profile says ${otherYear}. These notes follow the ${yearsLabel(course.years!)} syllabus.`
                    : undefined
                }
                href={href}
              />
            ))}
            {library.map(({ slug, subject, notes }) => (
              <CourseRow
                key={slug}
                slug={slug}
                title={subject}
                detail={notes ? "Community notes" : "Community resources"}
                href={`/resources/${slug}${notes ? "#notes" : ""}`}
              />
            ))}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section aria-labelledby="courses" className="mb-10">
          <h2 id="courses" className="study-section mb-4">
            {matched.length || library.length ? "More courses" : "Courses"}
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {others.map((course) => {
              const chosen = pathways[course.id];
              // Ask for the level only when nobody has said yet.
              const ask = course.fullHref && !chosen;
              return (
                <CourseRow
                  key={course.href}
                  slug={course.subject}
                  title={course.title}
                  detail={courseDetail(course, ask ? "" : chosen === "full" ? "A Level" : course.levelLabel)}
                  href={ask ? undefined : chosen === "full" && course.fullHref ? course.fullHref : course.href}
                >
                  <span className="flex flex-1 gap-2 text-sm font-semibold sm:flex-none">
                    {[
                      { id: "as" as const, label: course.levelLabel, href: course.href },
                      { id: "full" as const, label: "Full A Level", href: course.fullHref ?? course.href },
                    ].map((option) => (
                      <Link
                        key={option.id}
                        href={option.href}
                        onClick={() => savePathway(course.id, option.id)}
                        aria-label={`${course.title}, ${option.label}`}
                        className="flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-sky-50 px-4 text-sky-800 transition hover:bg-sky-100"
                      >
                        {option.label}
                      </Link>
                    ))}
                  </span>
                </CourseRow>
              );
            })}
          </ul>
        </section>
      )}
      <section aria-labelledby="library">
        <h2 id="library" className="study-section mb-4">
          Find notes
        </h2>
        <div className="mb-6">
          <StudyFilter query={query} setQuery={setQuery} placeholder="Search topics or codes" />
        </div>
        {lessons.length > 0 && (
          <div className="mb-8">
            <h3 className="mb-3 font-semibold">Lessons</h3>
            <LinkList items={shown} />
            {lessons.length > LIMIT && (
              <button
                type="button"
                aria-expanded={all}
                onClick={() => setAll(!all)}
                className="mt-1 min-h-11 rounded-lg px-2 text-sm font-medium text-sky-700 hover:underline"
              >
                {all ? "Show fewer" : `Show all ${lessons.length}`}
              </button>
            )}
          </div>
        )}
        {results.length > 0 && (
          <>
            <h3 className="mb-3 font-semibold">Community notes by subject</h3>
            <SubjectGrid
              subjects={results}
              priority={library.map((s) => s.slug)}
              section="#notes"
              // Beside a course for one syllabus, the library is the second choice and reads as a plain list.
              list={courses.some((course) => course.years)}
            />
          </>
        )}
        {!results.length && !lessons.length && (
          <p role="status" className="rounded-2xl bg-slate-50 p-6 text-slate-600">
            No matching notes.{" "}
            <button type="button" className="font-medium text-sky-700 underline" onClick={() => setQuery("")}>
              Clear search
            </button>
          </p>
        )}
      </section>
    </PersonalArea>
  );
}
