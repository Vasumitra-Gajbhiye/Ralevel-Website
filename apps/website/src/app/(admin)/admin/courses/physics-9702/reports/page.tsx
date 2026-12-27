import { courseSettings } from "@/lib/course/settings";
import Frame, { Filters } from "@/components/course/staff/Frame";
import { ReportActions, ReopenButton } from "@/components/course/staff/ReportActions";
import { Pill, card, onDay } from "@/components/course/staff/ui";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { STAFF_BASE, itemHref } from "@/lib/course/content/staff-urls";
import { listItems } from "@/lib/course/content/store";
import { isHidden, revisionOf, shownRevision, type QuestionBody } from "@/lib/course/content/types";
import { plainLine, planSection } from "@/lib/course/content/views";
import { REPORT_LABELS } from "@/lib/course/reports";
import { listReports } from "@/lib/course/reports-server";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: `Reports | ${courseSettings.name}` };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, course } = page;
  const closed = (await searchParams).show === "closed";
  const [items, open, shown] = await Promise.all([listItems(course), listReports(course), closed ? listReports(course, { open: false }) : null]);
  const reports = shown ?? open;

  return (
    <Frame tab="reports" years={entry.edition.years} waiting={items.filter((i) => i.review?.status === "waiting").length} reports={open.length}>
      <Filters
        label="Show reports"
        current={closed ? "closed" : "open"}
        options={[
          { id: "open", label: "Open", href: `${STAFF_BASE}/reports`, count: open.length },
          { id: "closed", label: "Closed", href: `${STAFF_BASE}/reports?show=closed` },
        ]}
      />
      {reports.length === 0 ? (
        <p className="mt-10 text-center text-sm text-slate-600">{closed ? "No closed reports yet." : "No open reports. Students send them with “Report an issue”."}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {reports.map((report) => {
            const kind = report.question ? "question" : "section";
            const ref = report.question ?? report.section;
            const item = items.find((i) => i.kind === kind && i.topicId === report.topicId && i.ref === ref);
            const body = item && (revisionOf(item, report.revision)?.body as QuestionBody | undefined);
            const section = planSection(entry, report.topicId, report.section)?.title ?? report.section;
            const now = item && shownRevision(item);
            const state = !item ? "No longer in the course" : isHidden(item) ? "Hidden now" : now && now > report.revision ? `Now version ${now}` : "Still what students see";
            return (
              <li key={report.id} className={`${card} px-5 py-4`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="font-semibold text-slate-900">{REPORT_LABELS[report.category]}</h2>
                  {report.status !== "open" && <Pill>{report.status === "fixed" ? "Fixed" : "Nothing to change"}</Pill>}
                </div>
                <p className="mt-1 break-words text-sm leading-relaxed text-slate-600">
                  {report.question && body?.prompt ? plainLine(body.prompt, 100) : `${section}, ${report.view === "quick" ? "quick revision" : "full notes"}`}
                </p>
                {report.note && <p className="mt-3 whitespace-pre-wrap break-words border-l-2 border-sky-200 pl-4 text-[15px] leading-relaxed text-slate-800">{report.note}</p>}
                <p className="mt-3 text-sm text-slate-500">
                  Version {report.revision} · {onDay(report.createdAt)} · {state}
                </p>
                {report.closed && (
                  <p className="mt-1 text-sm text-slate-600">
                    Closed by {report.closed.by}, {onDay(report.closed.at)}
                    {report.closed.note && `. ${report.closed.note}`}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-x-6">
                  {item && (
                    <Link href={itemHref(item, report.revision)} className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline">
                      Open the version they saw
                    </Link>
                  )}
                  {report.status === "open" ? <ReportActions course={course} id={report.id} /> : <ReopenButton course={course} id={report.id} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Frame>
  );
}
