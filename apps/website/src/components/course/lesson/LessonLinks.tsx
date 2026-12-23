import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";

/**
 * The other pages for this topic. Each is a page of its own, not a view of
 * this one, and the arrow leaving the box says so.
 */
export default function LessonLinks({ links }: { links: readonly { label: string; href?: string }[] }) {
  return (
    <nav aria-label="More for this topic" className="mt-6 flex flex-wrap gap-3">
      {links.map(
        ({ label, href }) =>
          href && (
            <Link
              key={label}
              href={href}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
            >
              {label}
              <SquareArrowOutUpRight aria-hidden size={15} className="shrink-0" />
            </Link>
          ),
      )}
    </nav>
  );
}
