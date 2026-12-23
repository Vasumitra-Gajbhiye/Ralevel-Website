import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";

/**
 * Buttons to other pages, such as a topic's revision notes and practice. Each is a page of its own, not a view of
 * this one, and the arrow leaving the box says so.
 */
export default function LessonLinks({ links, name = "More for this topic", className = "mt-6" }: { links: readonly { label: string; href?: string }[]; name?: string; className?: string }) {
  return (
    <nav aria-label={name} className={`${className} flex flex-wrap gap-3`}>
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
