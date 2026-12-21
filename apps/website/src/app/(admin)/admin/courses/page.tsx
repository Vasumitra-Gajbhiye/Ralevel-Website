import { guardSection } from "@/lib/admin-access/page-guard";
import { COURSE_ENTRIES } from "@/lib/course/registry";
import Link from "next/link";
import { StatusPill } from "./physics-9702/parts";

export const metadata = { title: "Course maps | Admin" };

export default async function CourseMapsPage() {
  const denied = await guardSection("courses");
  if (denied) return denied;

  return (
    <div className="mx-auto max-w-4xl space-y-8 tracking-normal">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Course maps</h1>
        <p className="mt-1 text-sm text-slate-500">
          Check that each syllabus, its lesson anchors and the legacy material line up before students see a change.
        </p>
      </div>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {COURSE_ENTRIES.map(({ edition }) => (
          <li key={edition.key}>
            <Link
              href={`/admin/courses/${edition.subject}-${edition.code}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500"
            >
              <span className="min-w-0 flex-1 break-words">
                <span className="block text-sm font-medium text-slate-900">{edition.title}</span>
                <span className="block text-sm text-slate-500">
                  {edition.years.replace("-", "–")} exam years
                </span>
              </span>
              <StatusPill status={edition.structureReview.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
