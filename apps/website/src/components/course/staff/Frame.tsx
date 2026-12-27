import { localPilotTools } from "@/lib/physics9702/pilot";
import { courseSettings } from "@/lib/course/settings";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import Link from "next/link";
import TabList from "./TabList";
import type { ReactNode } from "react";

const TABS = [
  { id: "review", label: "Review", href: STAFF_BASE },
  { id: "coverage", label: "Coverage", href: `${STAFF_BASE}/coverage` },
  { id: "reports", label: "Reports", href: `${STAFF_BASE}/reports` },
  { id: "queue", label: "Writing queue", href: `${STAFF_BASE}/queue` },
  { id: "drafts", label: "Rehearsal", href: `${STAFF_BASE}/drafts` },
  { id: "pilot", label: "Student test", href: `${STAFF_BASE}/pilot` },
] as const;

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

/** The staff pages for one course. */
export default function Frame({
  tab,
  years,
  topicId,
  waiting = 0,
  reports = 0,
  action,
  children,
}: {
  tab: (typeof TABS)[number]["id"];
  years: string;
  topicId?: string;
  waiting?: number;
  reports?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  const topic = topicId ? `?topic=${topicId}` : "";
  const counts: Record<string, number> = { review: waiting, reports };
  return (
    <div className="mx-auto max-w-4xl tracking-normal">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{courseSettings.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            For {years.replace("-", "–")} exams ·{" "}
            <Link href={`${STAFF_BASE}/map${topic}`} className={`rounded-sm underline underline-offset-2 hover:text-sky-700 ${focus}`}>
              Course map
            </Link>
          </p>
        </div>
        {action}
      </header>
      <TabList label={courseSettings.name}>
        {TABS.filter(t => t.id !== "drafts" || localPilotTools()).map(({ id, label, href }) => (
          <Link
            key={id}
            href={["review", "coverage", "drafts"].includes(id) ? href + topic : href}
            aria-current={id === tab ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-t-md border-b-2 px-1.5 text-sm sm:px-3 font-medium ${focus} focus-visible:ring-inset ${
              id === tab ? "border-sky-700 text-sky-800" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {label}
            {counts[id] > 0 && (
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs tabular-nums text-sky-800">
                {counts[id]}
                <span className="sr-only"> open</span>
              </span>
            )}
          </Link>
        ))}
      </TabList>
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** Links that narrow a list. */
export function Filters({ label, options, current }: { label: string; options: { id: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Link
          key={o.id}
          href={o.href}
          aria-current={o.id === current ? "true" : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium sm:min-h-9 ${focus} ${
            o.id === current ? "border-sky-700 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600 hover:border-sky-300"
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="tabular-nums">{o.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
