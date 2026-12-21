import ContinueSection from "@/components/study/ContinueSection";
import SubjectsSection from "@/components/study/SubjectsSection";
import TodaySection from "@/components/study/TodaySection";
import { getCachedResourceSubjects } from "@/lib/data/resources-homepage";
import { getCoverage, type CoverageLine } from "@/lib/flashcards/coverage";
import { countDue } from "@/lib/flashcards/progress";
import { getNextDue, getStudyOverview } from "@/lib/flashcards/stats";
import { getAuthSession } from "@/lib/getAuthSession";
import { getToday } from "@/lib/study/activity";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "My study | r/alevel",
  robots: { index: false },
};

/** Decks in Continue. */
const CONTINUE = 3;

export default async function StudyPage() {
  const session = await getAuthSession();
  if (!session) redirect("/sign-in?redirect_url=/study");
  const data = await load(session.userData.id);

  return (
    <div className="mx-auto min-h-[70lvh] max-w-3xl px-5 pb-24 pt-24">
      <h1 className="mb-10 mt-3 text-3xl font-bold sm:text-4xl">My study</h1>
      {!data ? (
        <p className="text-slate-500">Your progress couldn&apos;t load. Try again in a minute.</p>
      ) : data.overview.decks.length === 0 ? (
        <p className="text-slate-600">
          Nothing studied yet.{" "}
          <Link href="/flashcards" className="font-semibold text-blue-600 hover:underline">
            Pick a subject to start
          </Link>
        </p>
      ) : (
        <div className="space-y-12">
          <TodaySection
            today={data.today}
            dueNow={data.dueNow}
            nextDue={data.nextDue}
            now={data.now}
          />
          <ContinueSection decks={data.overview.decks.slice(0, CONTINUE)} />
          <SubjectsSection subjects={data.overview.subjects} coverage={data.coverage} />
        </div>
      )}
    </div>
  );
}

async function load(userId: string) {
  try {
    const now = new Date();
    const subjects = await getCachedResourceSubjects();
    const [today, dueNow, nextDue, overview] = await Promise.all([
      getToday(userId, now),
      countDue(userId),
      getNextDue(userId, now),
      getStudyOverview(userId, new Map(subjects.map((s) => [s.slug, s.subject]))),
    ]);
    const coverage = await loadCoverage(
      userId,
      overview.subjects.map((subject) => subject.slug),
    );
    return { now, today, dueNow, nextDue, overview, coverage };
  } catch (error) {
    console.error("Loading My study failed:", error);
    return null;
  }
}

/** Coverage is extra: if it fails, the rest of the page still shows. */
async function loadCoverage(
  userId: string,
  subjects: string[],
): Promise<Record<string, CoverageLine[]>> {
  try {
    return await getCoverage(userId, subjects);
  } catch (error) {
    console.error("Loading syllabus coverage failed:", error);
    return {};
  }
}
