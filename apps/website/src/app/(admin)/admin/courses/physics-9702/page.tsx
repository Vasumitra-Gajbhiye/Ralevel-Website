import { courseSettings } from "@/lib/course/settings";
import Frame, { Filters } from "@/components/course/staff/Frame";
import RefreshPages from "@/components/course/staff/RefreshPages";
import { Pill, StatusPill, card, plural, secondary } from "@/components/course/staff/ui";
import { countOpenReports } from "@/lib/course/reports-server";
import { liveCourse } from "@/lib/course/content/live";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { STAFF_BASE, itemHref, newQuestionHref } from "@/lib/course/content/staff-urls";
import { listItems } from "@/lib/course/content/store";
import type { Status } from "@/lib/course/content/types";
import { listRows, type Row } from "@/lib/course/content/views";
import { contentGaps } from "@/lib/course/practice/notebook";
import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: `Review | ${courseSettings.name}` };

const SHOW: { id: string; label: string; has: (status: Status) => boolean; empty: string }[] = [
  { id: "review", label: "To review", has: (s) => s === "waiting", empty: "Nothing is waiting. New versions show up here when someone sends them." },
  { id: "changes", label: "Needs changes", has: (s) => s === "sent_back" || s === "draft" || s === "hidden", empty: "Nothing needs changing right now." },
  { id: "approved", label: "Approved", has: (s) => s === "approved", empty: "Nothing has been approved yet." },
  { id: "all", label: "All", has: () => true, empty: "Nothing has been written yet." },
];

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, course } = page;
  const { show } = await searchParams;
  const current = SHOW.find((s) => s.id === show) ?? SHOW[0];

  const [items, reports, gaps] = await Promise.all([
    listItems(course),
    countOpenReports(course),
    liveCourse(entry).then(contentGaps).catch(() => []),
  ]);
  const rows = listRows(entry, items, reports);
  const shown = rows.filter((row) => current.has(row.status));
  const groups = Map.groupBy(shown, (row) => `${row.topicId} ${row.sectionTitle}`);

  // TODO(phase-2): carry topicId on contentGaps and let staff choose a topic for new questions.
  return (
    <Frame
      tab="review"
      years={entry.edition.years}
      waiting={rows.filter((r) => r.status === "waiting").length}
      reports={[...reports.values()].reduce((a, b) => a + b, 0)}
      action={
        <Link href={newQuestionHref(courseSettings.model.topicId)} className={secondary}>
          <Plus aria-hidden size={16} />
          New question
        </Link>
      }
    >
      {gaps.length > 0 && (
        <div className="mb-6 rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <p className="font-medium">Students have run out of new questions on:</p>
          <ul className="mt-1">
            {gaps.map((gap) => (
              <li key={gap.skill} className="flex flex-wrap items-center gap-x-3">
                {gap.title}, {plural(gap.students, "student")}
                <Link href={newQuestionHref(courseSettings.model.topicId, gap.skill)} className="inline-flex min-h-11 items-center font-medium text-sky-800 underline underline-offset-2">
                  Write one
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Filters
        label="Show"
        current={current.id}
        options={SHOW.map((s) => ({
          id: s.id,
          label: s.label,
          href: s.id === "review" ? STAFF_BASE : `${STAFF_BASE}?show=${s.id}`,
          count: rows.filter((r) => s.has(r.status)).length,
        }))}
      />
      {shown.length === 0 ? (
        <p className="mt-10 text-center text-sm text-slate-600">{current.empty}</p>
      ) : (
        <div className="mt-6 space-y-8">
          {[...groups].map(([title, list]) => (
            <section key={title}>
              <h2 className="mb-2 text-sm font-semibold text-slate-900">{title}</h2>
              <ul className={`${card} divide-y divide-slate-100 overflow-hidden`}>
                {list.map((row) => (
                  <li key={row.id}>
                    <ReviewRow row={row} showStatus={current.id !== "review" && current.id !== "approved"} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <RefreshPages course={course} />
    </Frame>
  );
}

function ReviewRow({ row, showStatus }: { row: Row; showStatus: boolean }) {
  const meta = [row.kind === "figure" ? "Figure" : row.kind === "section" ? "Lesson section" : `Question on ${row.points[0]}`, row.use, row.revision > 1 && `Version ${row.revision}`, row.made];
  return (
    <Link
      href={itemHref(row)}
      className="flex items-center gap-4 px-4 py-3.5 hover:bg-sky-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 sm:px-5"
    >
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-medium leading-snug text-slate-900">{row.kind === "section" ? "Notes and quick revision" : row.title}</span>
        <span className="mt-1 block text-sm text-slate-500">{meta.filter(Boolean).join(" · ")}</span>
        {(showStatus || row.reports > 0) && (
          <span className="mt-2 flex flex-wrap gap-2">
            {showStatus && <StatusPill status={row.status} />}
            {row.reports > 0 && <Pill className="bg-amber-50 text-amber-900">{plural(row.reports, "report")}</Pill>}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden size={18} className="shrink-0 text-slate-400" />
    </Link>
  );
}
