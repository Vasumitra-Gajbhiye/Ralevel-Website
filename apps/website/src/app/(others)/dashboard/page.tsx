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
import { getStudyProgress } from "@/lib/flashcards/stats";
import { matchCourse } from "@/lib/study-dashboard";
import Dashboard from "./Dashboard";

export const metadata = {
  title: "Study dashboard | r/alevel",
  robots: { index: false },
};

export default async function DashboardPage() {
  const [session, subjects, decks] = await Promise.all([
    getAuthSession(),
    getStudySubjects(),
    getStudyDecks(),
  ]);
  const [profile, progress] = session
    ? await Promise.all([
        getUserProfile(),
        getStudyProgress(session.userData.id).catch(() => null),
      ])
    : [null, []];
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
      }))}
      unmatched={[...unmatched]}
      decks={decks.map(({ title, href, cardCount, name }) => ({
        title,
        href,
        cardCount,
        name,
      }))}
      progress={progress}
    />
  );
}
