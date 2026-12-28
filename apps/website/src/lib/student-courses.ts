import { matchCourses, type CourseSummary, type StudentSubject } from "./course/view";
import type { UserProfile } from "./data/user-profile";
import { examYear, profileCourses } from "./profile-courses";
import { matchProfileSubjects } from "./resource-subject-match";
import type { StudySubject } from "./study-catalogue";
import { matchCourse } from "./study-dashboard";

/** What /notes and /resources add for a signed-in student. Everything else on them is the same for everyone. */
export type StudentCourses = {
  /** The student's courses. `course` is the address of the course as the page lists it. */
  courses: { course: string; href: string; levelLabel: string; otherYear: number | null }[];
  /** The student's subjects that have no course here. */
  library: Pick<StudySubject, "slug" | "subject" | "notes">[];
  /** Slugs of the student's subjects, for the order of the resources. */
  subjects: string[];
};

export function studentCourses(profile: UserProfile, subjects: StudySubject[], courses: CourseSummary[]): StudentCourses {
  const { matched, unmatched } = matchCourses(courses, profileCourses(profile), (board) => examYear(profile, board));
  const library = (subject: StudentSubject) => matchCourse(subjects, subject);
  // A subject with a course on another board still has a library here.
  const own = new Map(unmatched.flatMap((s) => (library(s) ? [[library(s)!.slug, library(s)!]] : [])));
  return {
    courses: matched.map(({ course, ...rest }) => ({ course: course.href, ...rest })),
    library: [...own.values()].map(({ slug, subject, notes }) => ({ slug, subject, notes })),
    subjects: matchProfileSubjects([...profile.subjectsA2, ...profile.subjectsAS], subjects),
  };
}
