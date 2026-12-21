import PracticeSession from "@/components/practice/PracticeSession";
import { practiceEntries } from "@/lib/course/practice/bank";
import { readPracticeParams, type Params } from "@/lib/course/practice/request";
import "katex/dist/katex.min.css";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Practice set | r/alevel", robots: { index: false } };

export default async function PracticeSessionPage({ searchParams }: { searchParams: Promise<Params> }) {
  if (!practiceEntries().length) notFound();
  const params = await searchParams;
  // A saved set is on the student's device, so only the browser can open it.
  const request = params.id ? null : readPracticeParams(params);
  if (!params.id && !request) notFound();
  if (request && !request.topics.length) redirect("/practice");
  const { entry, ...rest } = request ?? {};
  return (
    <Suspense>
      <PracticeSession start={entry ? { course: entry.edition.key, topics: [], count: 5, ...rest } : null} />
    </Suspense>
  );
}
