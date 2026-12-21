import { plural } from "@/lib/flashcards/browse";
import type { OverviewSubject } from "@/lib/flashcards/stats";
import Link from "next/link";

/** Subjects the student has studied, by name. */
export default function SubjectsSection({ subjects }: { subjects: OverviewSubject[] }) {
  return (
    <section aria-labelledby="subjects">
      <h2 id="subjects" className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Your subjects
      </h2>
      <ul className="mt-3 divide-y divide-slate-100 border-y border-slate-100">
        {subjects.map((subject) => (
          <li key={subject.slug}>
            <Link href={`/flashcards/${subject.slug}`} className="block py-3 hover:bg-slate-50">
              <span className="block font-medium text-slate-900">{subject.name}</span>
              <span className="block text-sm text-slate-500">
                {plural(subject.decks, "deck")} · {plural(subject.learned, "card")} learned
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
