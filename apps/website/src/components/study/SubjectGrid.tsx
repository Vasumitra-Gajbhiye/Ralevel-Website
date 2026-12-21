"use client";
import {
  Atom,
  BookMarked,
  Bookmark,
  Braces,
  BriefcaseBusiness,
  Calculator,
  ChartNoAxesCombined,
  Dna,
  Earth,
  FlaskConical,
  Languages,
  Landmark,
  Music,
  Palette,
  PenLine,
  Scale,
  Sigma,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { StudySubject } from "@/lib/study-catalogue";

const icons: Record<string, LucideIcon> = {
  physics: Atom,
  biology: Dna,
  chemistry: FlaskConical,
  mathematics: Sigma,
  "further-mathematics": Calculator,
  "computer-science": Braces,
  "information-technology": Braces,
  accounting: Calculator,
  business: BriefcaseBusiness,
  economics: ChartNoAxesCombined,
  geography: Earth,
  history: Landmark,
  law: Scale,
  sociology: Users,
  "art-and-design": Palette,
  "english-language": PenLine,
  music: Music,
  spanish: Languages,
  french: Languages,
  arabic: Languages,
  urdu: Languages,
};
export function SubjectIcon({ slug }: { slug: string }) {
  const Icon = icons[slug] ?? BookMarked;
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
      <Icon aria-hidden size={23} strokeWidth={1.8} />
    </span>
  );
}

export function useSaved(storageKey = "ralevel.savedSubjects") {
  const [saved, setSaved] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const value: unknown = JSON.parse(
          localStorage.getItem(storageKey) ?? "[]",
        );
        if (Array.isArray(value))
          setSaved(value.filter((v) => typeof v === "string"));
      } catch {
        setFailed(true);
      }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [storageKey]);
  function toggle(slug: string) {
    const next = saved.includes(slug)
      ? saved.filter((s) => s !== slug)
      : [slug, ...saved];
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return { saved, toggle, failed };
}

export function SaveSubject({
  subject,
  slug,
  saved,
  toggle,
}: {
  subject: string;
  slug: string;
  saved: string[];
  toggle: (slug: string) => void;
}) {
  const active = saved.includes(slug);
  const label = active
    ? "Remove " + subject + " from saved subjects"
    : "Save " + subject + " on this device";
  return (
    <button
      type="button"
      onClick={() => toggle(slug)}
      aria-label={label}
      title={label}
      className={
        "grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sky-50 hover:text-sky-700 " +
        (active ? "text-sky-700" : "text-slate-400")
      }
    >
      <Bookmark size={19} fill={active ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}

const defaults = [
  "mathematics",
  "physics",
  "chemistry",
  "biology",
  "computer-science",
  "economics",
];
export default function SubjectGrid({
  subjects,
  priority = [],
  home = false,
  section = "",
  params = "",
}: {
  subjects: StudySubject[];
  priority?: string[];
  home?: boolean;
  section?: string;
  params?: string;
}) {
  const { saved, toggle, failed } = useSaved();
  const order = [...saved, ...priority, ...(home ? defaults : [])];
  const rank = (slug: string) =>
    order.includes(slug) ? order.indexOf(slug) : order.length;
  const sorted = [...subjects].sort((a, b) => rank(a.slug) - rank(b.slug));
  const visible = home ? sorted.slice(0, 6) : sorted;
  return (
    <>
      {failed && (
        <p role="status" className="mb-4 text-sm text-slate-600">
          Your browser is blocking saved subjects.
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map(({ slug, subject, notes, papers }) => (
          <li
            key={slug}
            className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white pr-2 transition hover:border-sky-300 hover:shadow-sm"
          >
            <Link
              prefetch={false}
              className="flex min-h-20 min-w-0 flex-1 items-center gap-4 rounded-xl py-4 pl-4 font-medium tracking-tight hover:text-sky-700"
              href={"/resources/" + slug + params + section}
            >
              <SubjectIcon slug={slug} />
              <span>
                {subject}
                {section && (
                  <span className="block text-xs font-normal tracking-normal text-slate-500">
                    {section === "#papers"
                      ? !papers[0]?.year
                        ? "Exam board archive"
                        : papers.length +
                          (papers.length === 1 ? " paper set" : " paper sets")
                      : notes + (notes === 1 ? " resource" : " resources")}
                  </span>
                )}
              </span>
            </Link>
            <SaveSubject
              subject={subject}
              slug={slug}
              saved={saved}
              toggle={toggle}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
