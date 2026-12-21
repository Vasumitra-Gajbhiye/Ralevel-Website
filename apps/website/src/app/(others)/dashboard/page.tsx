import { Suspense } from "react";
import {
  formFromProfile,
  parseSubjectKey,
  boardName,
  upcomingSittings,
  formatSession,
} from "@/components/profile/profile-utils";
import { getAuthSession } from "@/lib/getAuthSession";
import { getUserProfile } from "@/lib/data/user-profile";
import { getStudySubjects, getStudyDecks } from "@/lib/data/study";
import SubjectsSection from "@/components/study/SubjectsSection";
import TodaySection from "@/components/study/TodaySection";
import { getToday } from "@/lib/study/activity";
import { getCoverage } from "@/lib/flashcards/coverage";
import {
  getNextDue,
  getStudyProgress,
  type OverviewSubject,
} from "@/lib/flashcards/stats";
import { getCourseLessons, getCourses, getSavedLessons } from "@/lib/course/catalogue";
import { liveCourse } from "@/lib/course/content/live";
import { practiceEntries } from "@/lib/course/practice/bank";
import { accountNotebook } from "@/lib/course/practice/notebook";
import { matchCourses } from "@/lib/course/view";
import { profileCourses } from "@/lib/profile-courses";
import { studyNow } from "@/lib/study/clock-server";
import { localDay } from "@/lib/study/days";
import { getSettings } from "@/lib/study/settings";
import { matchCourse } from "@/lib/study-dashboard";
import Dashboard from "./Dashboard";

export const metadata = {
  title: "Study dashboard | r/alevel",
  robots: { index: false },
};

export default async function DashboardPage() {
  const [session, courseList, savedLessons, lessons, subjects, decks] = await Promise.all([
    getAuthSession(),
    // Course links are a shortcut, so the dashboard loads without them.
    getCourses().catch(() => []),
    getSavedLessons().catch(() => []),
    getCourseLessons().catch(() => []),
    getStudySubjects(),
    getStudyDecks(),
  ]);
  const now = await studyNow();
  // One course has practice for now.
  const [practice] = practiceEntries();
  const [profile, progress, today, nextDue, notebook] = session
    ? await Promise.all([
        getUserProfile(),
        getStudyProgress(session.userData.id, now).catch(() => null),
        getToday(session.userData.id, now).catch(() => null),
        getNextDue(session.userData.id, now).catch(() => null),
        practice &&
          getSettings(session.userData.id)
            .then(async ({ timeZone }) => accountNotebook(session.userData.id, await liveCourse(practice), { today: localDay(now, timeZone) }))
            .catch(() => null),
      ])
    : [null, [], null, null, null];

  // Use the same live cards for subject totals and the deck list.
  const bySubject = Map.groupBy(progress ?? [], (deck) => deck.subject);
  const studied = subjects.flatMap(({ slug, subject }) => {
    const list = bySubject.get(slug);
    return list
      ? [
          {
            slug,
            name: subject,
            decks: list.length,
            learned: list.reduce((total, deck) => total + deck.learned, 0),
          },
        ]
      : [];
  });
  const courses = new Map<string, string[]>();
  const unmatched = new Set<string>();
  if (profile) {
    for (const { key, level } of formFromProfile(profile).subjects) {
      const parsed = parseSubjectKey(key);
      const found = matchCourse(subjects, parsed);
      if (!found) {
        unmatched.add(parsed.name);
        continue;
      }
      const label = [boardName(parsed.board), parsed.code, level]
        .filter(Boolean)
        .join(" · ");
      courses.set(found.slug, [...(courses.get(found.slug) ?? []), label]);
    }
  }
  // Link to a course only when the student's own board and code match it, and
  // never when one row stands for two of their courses.
  const courseHrefs = new Map(
    (profile ? matchCourses(courseList, profileCourses(profile)).matched : [])
      .filter((m) => courses.get(m.course.subject)?.length === 1)
      .map((m) => [m.course.subject, m.href]),
  );
  const sitting = profile?.boards
    .flatMap((board) => upcomingSittings(board))
    .filter((s) => profile.examSession.includes(s.key))
    .sort((a, b) => a.order - b.order)[0];
  const name = (profile?.name.trim() || session?.user.name || "")
    .trim()
    .split(/\s+/)[0];
  const deckSubjects = new Set(decks.map((d) => d.subject));
  return (
    <Dashboard
      key={session?.userId ?? "guest"}
      account={session?.userId}
      name={name}
      sitting={sitting && formatSession(sitting.key)}
      subjects={subjects.map((s) => ({
        slug: s.slug,
        subject: s.subject,
        course: courses.get(s.slug)?.join(" / ") ?? "",
        notes: s.notes > 0,
        papers: s.papers.length > 0,
        decks: deckSubjects.has(s.slug),
        courseHref: courseHrefs.get(s.slug),
      }))}
      unmatched={[...unmatched]}
      savedLessons={savedLessons}
      lessons={lessons}
      decks={decks.map(({ title, href, cardCount, name }) => ({
        title,
        href,
        cardCount,
        name,
      }))}
      progress={progress}
      practice={
        practice && {
          course: practice.edition.key,
          subject: practice.edition.subject,
          notebook: notebook ?? null,
        }
      }
      dailyGoal={
        today && (
          <TodaySection
            key="today"
            today={today}
            now={now}
            nextDue={progress?.some((d) => d.due) ? null : nextDue}
          />
        )
      }
      subjectProgress={
        session &&
        studied.length > 0 && (
          <Suspense
            key="subjects"
            fallback={<SubjectsSection subjects={studied} coverage={{}} />}
          >
            <SubjectCoverage userId={session.userData.id} subjects={studied} />
          </Suspense>
        )
      }
    />
  );
}

// Students can start reviewing while the syllabus breakdown loads.
async function SubjectCoverage({
  userId,
  subjects,
}: {
  userId: string;
  subjects: OverviewSubject[];
}) {
  const coverage = await getCoverage(
    userId,
    subjects.map((s) => s.slug),
  ).catch((error) => {
    console.error("Loading syllabus coverage failed:", error);
    return {};
  });
  return <SubjectsSection subjects={subjects} coverage={coverage} />;
}
