import { getCourseExtras } from "@/lib/course/extras";
import type { CourseView } from "@/lib/course/view";
import { PiArrowUpRightBold, PiCaretRightBold } from "react-icons/pi";
import Link from "next/link";

/** Quieter material around the course. Only links with something behind them. */
export default async function CourseExtras({ view }: { view: CourseView }) {
  const links = await getCourseExtras(view);
  if (!links.length) return null;
  const row = "group flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-sky-50";
  return (
    <aside aria-labelledby="more">
      <h2 id="more" className="mb-3 flex min-h-11 items-center text-lg font-semibold tracking-tight text-slate-900">
        More for {view.title}
      </h2>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 text-sm">
        {links.map(({ href, title, detail, external }) => {
          const Icon = external ? PiArrowUpRightBold : PiCaretRightBold;
          const body = (
            <>
              <span>
                <span className="block font-medium text-slate-800 group-hover:text-sky-700">{title}</span>
                <span className="block text-slate-500">{detail}</span>
              </span>
              <Icon aria-hidden size={17} className="shrink-0 text-slate-400 group-hover:text-sky-700" />
            </>
          );
          return (
            <li key={href}>
              {external ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className={row}>
                  {body}
                </a>
              ) : (
                <Link href={href} prefetch={false} className={row}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
