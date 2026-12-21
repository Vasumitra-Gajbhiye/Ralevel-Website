import Mistakes from "@/components/practice/Mistakes";
import { practiceEntries } from "@/lib/course/practice/bank";
import { readPracticeParams, type Params } from "@/lib/course/practice/request";
import "katex/dist/katex.min.css";
import { notFound } from "next/navigation";

export const metadata = { title: "Review mistakes | r/alevel", robots: { index: false } };

export default async function MistakesPage({ searchParams }: { searchParams: Promise<Params> }) {
  if (!practiceEntries().length) notFound();
  const request = readPracticeParams(await searchParams);
  if (!request) notFound();
  return (
    <div className="mx-auto w-full max-w-[46rem] px-5 pb-20 pt-8 text-slate-700 sm:px-6 sm:pt-10">
      <h1 className="study-title">Review mistakes</h1>
      <p className="mt-2 text-slate-600">
        Ideas you’ve missed come back as a new question on a later day. Get it right without the hint and it’s cleared.
      </p>
      <noscript>
        <p className="mt-6">Reviewing mistakes needs JavaScript. The lesson notes work without it.</p>
      </noscript>
      <Mistakes course={request.entry.edition.key} explicitEdition={request.explicitEdition} />
    </div>
  );
}
