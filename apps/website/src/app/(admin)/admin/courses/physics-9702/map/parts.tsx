import type { Review } from "@/lib/course/types";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

type Status = Review["status"];

const STATUS_LABEL: Record<Status, string> = {
  unverified: "Unverified",
  "source-checked": "Source-checked, awaiting reviewer",
  approved: "Approved",
};

const STATUS_STYLE: Record<Status, string> = {
  unverified: "bg-amber-50 text-amber-800 ring-amber-200",
  "source-checked": "bg-sky-50 text-sky-800 ring-sky-200",
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

/** Always carries its text, so colour is never the only signal. */
export function StatusPill({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** A page section with one h2. */
export function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {intro && <p className="text-sm text-slate-500">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2";

/** Native disclosure with a chevron that turns when open. */
export function Disclosure({
  summary,
  aside,
  open,
  children,
}: {
  summary: ReactNode;
  aside?: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group rounded-xl border border-slate-200 bg-white">
      <summary
        className={`flex cursor-pointer list-none items-start gap-2 rounded-xl px-4 py-3 text-sm [&::-webkit-details-marker]:hidden ${FOCUS}`}
      >
        <ChevronRight
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-90"
        />
        <span className="min-w-0 flex-1 break-words font-medium text-slate-900">{summary}</span>
        {aside && <span className="shrink-0 text-slate-500 tabular-nums">{aside}</span>}
      </summary>
      <div className="border-t border-slate-100 px-4 py-3">{children}</div>
    </details>
  );
}

export const linkClass = `text-cyan-700 underline-offset-2 hover:underline ${FOCUS} rounded-sm`;
export const mutedLinkClass = `text-slate-500 underline-offset-2 hover:underline ${FOCUS} rounded-sm`;
