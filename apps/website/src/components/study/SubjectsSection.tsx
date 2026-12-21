import { plural } from "@/lib/flashcards/browse";
import type { CoverageLine } from "@/lib/flashcards/coverage";
import type { OverviewSubject } from "@/lib/flashcards/stats";
import Link from "next/link";

/** Subjects the student has studied, by name, with syllabus coverage where known. */
export default function SubjectsSection({
  subjects,
  coverage,
}: {
  subjects: OverviewSubject[];
  /** Lines by subject slug. */
  coverage: Record<string, CoverageLine[]>;
}) {
  return (
    <section aria-labelledby="coverage" className="mt-8">
      <h2 id="coverage" className="study-section">
        Flashcard progress by subject
      </h2>
      <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
        {subjects.map((subject) => (
          <li key={subject.slug}>
            <Link href={`/flashcards/${subject.slug}`} className="block break-words p-5 hover:bg-slate-50">
              <span className="block font-medium text-slate-900">{subject.name}</span>
              <span className="block text-sm text-slate-500">
                {plural(subject.decks, "deck")} · {plural(subject.learned, "card")} learned
              </span>
              {coverage[subject.slug]?.map((line) => (
                <Coverage key={line.outlineId} line={line} />
              ))}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Coverage({ line }: { line: CoverageLine }) {
  const percent = line.totalPoints ? Math.floor((line.learnedPoints / line.totalPoints) * 100) : 0;
  const label = `${line.learnedPoints} of ${line.totalPoints} syllabus points learned`;
  return (
    <span className="mt-2 block text-sm text-slate-600">
      {line.label} · {percent}% of syllabus points learned
      <span
        role="progressbar"
        aria-label={`${line.label}: ${label}`}
        title={label}
        aria-valuemin={0}
        aria-valuemax={line.totalPoints}
        aria-valuenow={line.learnedPoints}
        className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-100"
      >
        <span className="block h-full rounded-full bg-cyan-500" style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
}
