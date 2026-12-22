import RehearsalCheck from "@/components/practice/RehearsalCheck";
import { rehearsalView } from "@/lib/physics9702/rehearsal/view";
import { notFound } from "next/navigation";

export const metadata = { title: "Rehearsal check | r/alevel", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Local pilot only. Opened in each participant's browser profile before a session. */
export default async function RehearsalCheckPage() {
  const view = await rehearsalView();
  if (!view) notFound();
  const { database, rehearsal, analytics, redis, reports, accountsClosed, current } = view;
  return (
    <div className="mx-auto w-full max-w-[46rem] px-5 pb-20 pt-8 text-slate-700 sm:px-6 sm:pt-10">
      <h1 className="study-title">Rehearsal check</h1>
      <p className="mt-2 text-slate-600">For the person running the session. Open this in the participant’s own browser profile before they start.</p>
      <noscript>
        <p className="mt-6">This check needs JavaScript.</p>
      </noscript>
      <RehearsalCheck server={{ database, rehearsal, analytics, redis, reports, accountsClosed }} current={current} />
    </div>
  );
}
