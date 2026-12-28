"use client";

import { savePathway } from "@/lib/course/reading";
import type { CourseView } from "@/lib/course/view";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PiArrowUpRightBold, PiCaretDownBold, PiCheckBold } from "react-icons/pi";
import Link from "next/link";

/** Level and exam years for a course. Changing them never edits the profile. */
export default function EditionPicker({
  courseId,
  edition,
}: {
  courseId: string;
  edition: NonNullable<CourseView["edition"]>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <nav aria-label="Level" className="flex rounded-xl bg-slate-100 p-1 text-sm font-medium">
        {edition.pathways.map(({ id, label, href }) => (
          <Link
            key={id}
            href={href}
            scroll={false}
            onClick={() => savePathway(courseId, id)}
            aria-current={id === edition.pathway ? "page" : undefined}
            className="flex min-h-11 items-center rounded-lg px-4 text-slate-600 hover:text-sky-800 aria-[current=page]:bg-white aria-[current=page]:text-sky-800 aria-[current=page]:shadow-sm"
          >
            {label}
          </Link>
        ))}
      </nav>
      <Popover>
        <PopoverTrigger className="-ml-3 flex min-h-11 items-center gap-2 rounded-xl px-3 min-[420px]:ml-0 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-sky-800">
          Exams in {edition.years}
          <PiCaretDownBold size={16} aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 rounded-2xl p-4 text-sm tracking-normal">
          <p className="font-semibold text-slate-900">Exam years</p>
          <p className="mt-3 flex items-center gap-2 text-sky-800">
            <PiCheckBold size={16} aria-hidden />
            {edition.years} <span className="sr-only">(selected)</span>
          </p>
          {edition.planned.map((planned) => (
            <div key={planned.years} className="mt-3 border-t border-slate-100 pt-3 text-slate-600">
              <p>{planned.years} isn’t covered here yet. Some topics may differ.</p>
              <a
                href={planned.syllabusUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex min-h-11 items-center gap-1 font-medium text-sky-700 hover:underline"
              >
                Read the {planned.years} syllabus
                <PiArrowUpRightBold size={15} aria-hidden />
              </a>
            </div>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}
