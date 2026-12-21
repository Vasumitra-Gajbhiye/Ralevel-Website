import { formFromProfile, parseSubjectKey, upcomingSittings } from "@/components/profile/profile-utils";
import type { UserProfile } from "@/lib/data/user-profile";
import { normalizeBoard } from "./course/ids";
import type { StudentSubject } from "./course/view";
import type { BoardKey } from "./exam-constants";

// In a profile "Edexcel" always means the UK board; the international one has its own key.
const routeBoard = (key: string) => (key === "Edexcel" ? "edexcel-uk" : normalizeBoard(key));

/** The subjects a student chose in their profile, as course references. */
export function profileCourses(profile: UserProfile): StudentSubject[] {
  return formFromProfile(profile).subjects.map(({ key, level }) => {
    const { board, code, name } = parseSubjectKey(key);
    return { board: routeBoard(board), code, name, level };
  });
}

/** The year of the student's next sitting with a board, if they gave one. */
export function examYear(profile: UserProfile, board: string, now = new Date()): number | null {
  const next = profile.boards
    .filter((key) => routeBoard(key) === board)
    .flatMap((key) => upcomingSittings(key as BoardKey, now))
    .filter((sitting) => profile.examSession.includes(sitting.key))
    .sort((a, b) => a.order - b.order)[0];
  return next ? Math.floor(next.order / 12) : null;
}
