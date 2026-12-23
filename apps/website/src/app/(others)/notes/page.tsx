import NotesDirectory from "@/components/study/NotesDirectory";
import LessonLinks from "@/components/course/lesson/LessonLinks";
import { getCourseLinks, getCourses } from "@/lib/course/catalogue";
import { matchCourses, type StudentSubject } from "@/lib/course/view";
import { getStudySubjects } from "@/lib/data/study";
import { getUserProfile } from "@/lib/data/user-profile";
import { examYear, profileCourses } from "@/lib/profile-courses";
import { matchCourse } from "@/lib/study-dashboard";

const title = "A Level revision notes | r/alevel";
const description =
  "Free A Level revision notes. Follow a course in syllabus order, or browse community notes by subject.";

export const metadata = {
  title,
  description,
  alternates: { canonical: "/notes" },
  openGraph: { title, description, url: "/notes" },
};

// Lists the signed-in student's own courses first.
export const dynamic = "force-dynamic";

export default async function Notes() {
  const [subjects, courses, links, profile] = await Promise.all([
    getStudySubjects(),
    getCourses(),
    getCourseLinks(),
    // The directory still works when a profile can't be read.
    getUserProfile().catch(() => null),
  ]);
  const { matched, unmatched } = matchCourses(courses, profile ? profileCourses(profile) : [], (board) =>
    profile ? examYear(profile, board) : null,
  );
  const library = (subject: StudentSubject) => matchCourse(subjects, subject);
  // A subject with a course on another board still has a library here.
  const own = new Map(unmatched.flatMap((s) => (library(s) ? [[library(s)!.slug, library(s)!]] : [])));
  return (
    <div className="study-wrap pb-20 pt-10 text-slate-900 sm:pt-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="study-title">Notes</h1>
          <p className="mt-3 text-slate-600">Follow a course in syllabus order, or browse community notes by subject.</p>
        </div>
        <LessonLinks name="More notes" className="" links={[{ label: "Revision notes", href: "/revision-notes" }]} />
      </div>
      <NotesDirectory
        courses={courses}
        matched={matched}
        library={[...own.values()].map(({ slug, subject, notes }) => ({ slug, subject, notes }))}
        subjects={subjects.filter((s) => s.notes)}
        links={[...links.courses, ...links.topics, ...links.sections]}
      />
    </div>
  );
}
