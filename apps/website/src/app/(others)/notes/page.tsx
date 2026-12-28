import NotesDirectory from "@/components/study/NotesDirectory";
import LessonLinks from "@/components/course/lesson/LessonLinks";
import { getCourseLinks, getCourses } from "@/lib/course/catalogue";
import { getStudySubjects } from "@/lib/data/study";

const title = "A Level revision notes | r/alevel";
const description =
  "Free A Level revision notes. Follow a course in syllabus order, or browse community notes by subject.";

export const metadata = {
  title,
  description,
  alternates: { canonical: "/notes" },
  openGraph: { title, description, url: "/notes" },
};

// The same page for everyone. NotesDirectory puts a signed-in student's own courses first in the browser.
export const revalidate = 300;

export default async function Notes() {
  const [subjects, courses, links] = await Promise.all([
    getStudySubjects(),
    getCourses(),
    getCourseLinks(),
  ]);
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
        subjects={subjects.filter((s) => s.notes)}
        links={[...links.courses, ...links.topics, ...links.sections]}
      />
    </div>
  );
}
