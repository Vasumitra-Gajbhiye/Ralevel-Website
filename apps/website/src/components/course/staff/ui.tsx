import { type Status, STATUS_LABELS } from "@/lib/course/content/types";
import type { ReactNode } from "react";

// The look shared by the staff course pages.

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium disabled:opacity-60 ${focus}`;
export const primary = `${button} bg-sky-700 font-semibold text-white hover:bg-sky-800`;
export const secondary = `${button} border border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50`;
export const quiet = `inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-sky-700 hover:underline disabled:opacity-60 ${focus}`;
export const input =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 sm:text-sm";
export const card = "rounded-2xl border border-slate-200 bg-white";

const STATUS_STYLE: Record<Status, string> = {
  hidden: "bg-slate-100 text-slate-700",
  sent_back: "bg-amber-50 text-amber-900",
  waiting: "bg-sky-50 text-sky-800",
  draft: "bg-slate-100 text-slate-700",
  approved: "bg-emerald-50 text-emerald-800",
  empty: "bg-slate-100 text-slate-700",
};

export const Pill = ({ className = "bg-slate-100 text-slate-700", children }: { className?: string; children: ReactNode }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{children}</span>
);
export const StatusPill = ({ status }: { status: Status }) => <Pill className={STATUS_STYLE[status]}>{STATUS_LABELS[status]}</Pill>;

/** Why something couldn't be done, and what to fix. */
export function Problem({ error, problems }: { error: string; problems?: readonly string[] }) {
  return (
    <div role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <p className="font-medium">{error}</p>
      {!!problems?.length && (
        <ul className="mt-1.5 list-disc space-y-1 pl-5">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const onDay = (at: Date | string) => day.format(new Date(at));
