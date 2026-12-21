import Link from "next/link";
import type { ReactNode } from "react";

export const PRIMARY =
  "flex h-14 w-full items-center justify-center rounded-2xl bg-sky-700 font-semibold text-white transition hover:bg-sky-800";
export const SECONDARY = "text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline";

/** A short message in place of a card, with the way out below it. */
export default function EndScreen({
  title,
  detail,
  summary,
  exit,
  children,
}: {
  title: string;
  detail?: string;
  /** Shown between the detail and the way out. */
  summary?: ReactNode;
  exit: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="m-auto w-full max-w-sm py-10 text-center">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      {detail && <p className="mt-2 text-slate-500">{detail}</p>}
      {summary && <div className="mt-6 rounded-2xl bg-sky-50 p-5">{summary}</div>}
      <Link href={exit.href} className={`${PRIMARY} mt-8`}>
        {exit.label}
      </Link>
      {children && <div className="mt-4 space-y-4">{children}</div>}
    </div>
  );
}

/** The same message as a whole page, when there is nothing to study. */
export function EndPage(props: Parameters<typeof EndScreen>[0]) {
  return (
    <main className="flex min-h-dvh px-5 tracking-normal">
      <EndScreen {...props} />
    </main>
  );
}
