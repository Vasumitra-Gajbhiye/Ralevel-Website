import {
  ArrowUpRight,
  BookOpenText,
  Layers,
  Files,
  LayoutDashboard,
} from "lucide-react";
import Link from "next/link";

const tools = [
  {
    title: "Revision notes",
    href: "/notes",
    icon: BookOpenText,
    color: "bg-cyan-100 text-cyan-800",
  },
  {
    title: "Past papers",
    href: "/past-papers",
    icon: Files,
    color: "bg-blue-100 text-blue-700",
  },
  {
    title: "Flashcards",
    href: "/flashcards",
    icon: Layers,
    color: "bg-teal-100 text-teal-800",
  },
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    color: "bg-sky-100 text-sky-700",
  },
];

export default function StudyModeCards() {
  return (
    <section
      aria-label="Study tools"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
    >
      {tools.map(({ title, href, icon: Icon, color }) => (
        <Link
          key={href}
          href={href}
          className="group flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm font-semibold tracking-tight text-slate-900 transition hover:border-sky-300 hover:shadow-md motion-safe:hover:-translate-y-0.5 sm:flex-row sm:items-center sm:text-base"
        >
          <span
            className={
              "grid size-11 shrink-0 place-items-center rounded-xl " + color
            }
          >
            <Icon size={23} strokeWidth={1.9} aria-hidden />
          </span>
          {title}
          <ArrowUpRight
            size={17}
            aria-hidden
            className="ml-auto hidden text-slate-400 group-hover:text-sky-700 sm:block"
          />
        </Link>
      ))}
    </section>
  );
}
