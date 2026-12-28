"use client";
import type { IconType } from "react-icons";
import {
  PiAtom,
  PiBookBookmark,
  PiBookOpenText,
  PiBookmarkSimple,
  PiBookmarkSimpleFill,
  PiBriefcase,
  PiCalculator,
  PiChartLineUp,
  PiCode,
  PiDesktop,
  PiDna,
  PiFilmSlate,
  PiFlask,
  PiGlobeHemisphereWest,
  PiMaskHappy,
  PiMathOperations,
  PiMusicNotes,
  PiPalette,
  PiScales,
  PiScroll,
  PiSigma,
  PiTextAa,
  PiTranslate,
  PiUsersThree,
} from "react-icons/pi";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathways } from "@/components/course/useReading";
import { savePathway } from "@/lib/course/reading";
import { yearsLabel } from "@/lib/course/ids";
import type { CourseSummary } from "@/lib/course/view";
import type { StudySubject } from "@/lib/study-catalogue";

const icons: Record<string, IconType> = {
  physics: PiAtom,
  biology: PiDna,
  chemistry: PiFlask,
  mathematics: PiMathOperations,
  "further-mathematics": PiSigma,
  "computer-science": PiCode,
  "information-technology": PiDesktop,
  accounting: PiCalculator,
  business: PiBriefcase,
  economics: PiChartLineUp,
  geography: PiGlobeHemisphereWest,
  history: PiScroll,
  law: PiScales,
  sociology: PiUsersThree,
  "art-and-design": PiPalette,
  drama: PiMaskHappy,
  "media-studies": PiFilmSlate,
  "english-language": PiTextAa,
  "english-literature": PiBookOpenText,
  music: PiMusicNotes,
  spanish: PiTranslate,
  french: PiTranslate,
  arabic: PiTranslate,
  urdu: PiTranslate,
};
export function SubjectIcon({ slug }: { slug: string }) {
  const Glyph = icons[slug] ?? PiBookBookmark;
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
      <Glyph aria-hidden size={26} />
    </span>
  );
}

export function useSaved(storageKey = "ralevel.savedSubjects") {
  const [saved, setSaved] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const value: unknown = JSON.parse(
          localStorage.getItem(storageKey) ?? "[]",
        );
        if (Array.isArray(value))
          setSaved(value.filter((v) => typeof v === "string"));
      } catch {
        setFailed(true);
      }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [storageKey]);
  function toggle(slug: string) {
    const next = saved.includes(slug)
      ? saved.filter((s) => s !== slug)
      : [slug, ...saved];
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return { saved, toggle, failed };
}

export function SaveSubject({
  subject,
  slug,
  saved,
  toggle,
}: {
  subject: string;
  slug: string;
  saved: string[];
  toggle: (slug: string) => void;
}) {
  const active = saved.includes(slug);
  const label = active
    ? "Remove " + subject + " from saved subjects"
    : "Save " + subject + " on this device";
  return (
    <button
      type="button"
      onClick={() => toggle(slug)}
      aria-label={label}
      title={label}
      className={
        "grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sky-50 hover:text-sky-700 " +
        (active ? "text-sky-700" : "text-slate-400")
      }
    >
      {active ? (
        <PiBookmarkSimpleFill size={19} aria-hidden />
      ) : (
        <PiBookmarkSimple size={19} aria-hidden />
      )}
    </button>
  );
}

const defaults = [
  "mathematics",
  "physics",
  "chemistry",
  "biology",
  "computer-science",
  "economics",
];
const small =
  "flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline";

/**
 * A subject that has a course for one syllabus. The tile names that syllabus and opens the course at
 * the level chosen before. Nobody is asked twice: without a choice it offers both levels here.
 * The community library keeps its own link, for every other board.
 */
function CourseTile({
  subject,
  course,
  chosen,
  save,
}: {
  subject: StudySubject;
  course: CourseSummary;
  chosen?: "as" | "full";
  save: ReactNode;
}) {
  const levels = [
    { id: "as" as const, label: course.levelLabel, href: course.href },
    ...(course.fullHref
      ? [{ id: "full" as const, label: "Full A Level", href: course.fullHref }]
      : []),
  ];
  const known =
    levels.length === 1
      ? levels[0]
      : levels.find((level) => level.id === chosen);
  const body = (
    <>
      <SubjectIcon slug={subject.slug} />
      <span className="min-w-0">
        <span className="block">{subject.subject}</span>
        <span className="block text-xs font-normal tracking-normal text-slate-600">
          {[
            course.boardLabel,
            course.code,
            known?.label,
            course.years && `Exams in ${yearsLabel(course.years)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </>
  );
  const main =
    "flex min-h-20 min-w-0 flex-1 items-center gap-4 rounded-xl py-4 pl-4 font-medium tracking-tight";
  return (
    <li className="rounded-2xl border border-slate-200 bg-white transition hover:border-sky-300 hover:shadow-sm">
      <div className="flex items-center gap-1 pr-2">
        {known ? (
          <Link
            prefetch={false}
            href={known.href}
            className={main + " hover:text-sky-700"}
          >
            {body}
          </Link>
        ) : (
          <div className={main}>{body}</div>
        )}
        {save}
      </div>
      <div className="flex flex-wrap gap-x-5 border-t border-slate-100 px-4">
        {!known &&
          levels.map((level) => (
            <Link
              key={level.id}
              prefetch={false}
              href={level.href}
              onClick={() => savePathway(course.id, level.id)}
              aria-label={`${course.title}, ${level.label}`}
              className={small}
            >
              {level.label}
            </Link>
          ))}
        <Link
          prefetch={false}
          href={"/resources/" + subject.slug}
          className={small + " ml-auto !font-normal !text-slate-600"}
        >
          Community resources
          <span className="sr-only"> for {subject.subject}</span>
        </Link>
      </div>
    </li>
  );
}

export default function SubjectGrid({
  subjects,
  priority = [],
  home = false,
  section = "",
  params = "",
  courses = [],
  list = false,
}: {
  subjects: StudySubject[];
  priority?: string[];
  home?: boolean;
  section?: string;
  params?: string;
  /** Courses for one syllabus, which take over their subject's tile. */
  courses?: CourseSummary[];
  /** Plain divided rows instead of boxes, for a list that comes second on its page. */
  list?: boolean;
}) {
  const { saved, toggle, failed } = useSaved();
  const pathways = usePathways(courses.map((c) => c.id));
  const order = [...saved, ...priority, ...(home ? defaults : [])];
  const rank = (slug: string) =>
    order.includes(slug) ? order.indexOf(slug) : order.length;
  const sorted = [...subjects].sort((a, b) => rank(a.slug) - rank(b.slug));
  const visible = home ? sorted.slice(0, 6) : sorted;
  return (
    <>
      {failed && (
        <p role="status" className="mb-4 text-sm text-slate-600">
          Your browser is blocking saved subjects.
        </p>
      )}
      <ul
        className={
          list
            ? "grid gap-x-10 border-t border-slate-200 sm:grid-cols-2 lg:grid-cols-3"
            : // A course tile is taller than the rest, and the others keep their own height beside it.
              "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" +
              (courses.length ? " items-start" : "")
        }
      >
        {visible.map((item) => {
          const { slug, subject, notes, papers } = item;
          const course = courses.find((c) => c.subject === slug);
          const save = (
            <SaveSubject
              subject={subject}
              slug={slug}
              saved={saved}
              toggle={toggle}
            />
          );
          if (course)
            return (
              <CourseTile
                key={slug}
                subject={item}
                course={course}
                chosen={pathways[course.id]}
                save={save}
              />
            );
          return (
            <li
              key={slug}
              className={
                "flex items-center gap-1 " +
                (list
                  ? "border-b border-slate-200"
                  : "rounded-2xl border border-slate-200 bg-white pr-2 transition hover:border-sky-300 hover:shadow-sm")
              }
            >
              <Link
                prefetch={false}
                className={
                  "flex min-w-0 flex-1 items-center gap-4 rounded-xl font-medium tracking-tight hover:text-sky-700 " +
                  (list ? "min-h-16 py-2" : "min-h-20 py-4 pl-4")
                }
                href={"/resources/" + slug + params + section}
              >
                <SubjectIcon slug={slug} />
                <span>
                  {subject}
                  {section && (
                    <span className="block text-xs font-normal tracking-normal text-slate-500">
                      {section === "#papers"
                        ? !papers[0]?.year
                          ? "Exam board archive"
                          : papers.length +
                            (papers.length === 1 ? " paper set" : " paper sets")
                        : notes + (notes === 1 ? " resource" : " resources")}
                    </span>
                  )}
                </span>
              </Link>
              {save}
            </li>
          );
        })}
      </ul>
    </>
  );
}
