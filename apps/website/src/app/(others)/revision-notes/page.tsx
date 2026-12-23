import LessonLinks from "@/components/course/lesson/LessonLinks";
import RevisionList from "@/components/study/RevisionList";
import { getRevisionNotes } from "@/lib/course/catalogue";
import type { Metadata } from "next";

const title = "Revision notes | r/alevel";
const description = "Short A Level revision notes, one page for each topic: the key points, the mistake to avoid and a question to test yourself.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title,
    description,
    alternates: { canonical: "/revision-notes" },
    openGraph: { title, description, url: "/revision-notes" },
    // Nothing to find until a topic has some.
    ...(!(await getRevisionNotes()).length && { robots: { index: false } }),
  };
}

// A lesson that is approved or hidden shows, or goes, at once.
export const dynamic = "force-dynamic";

/** Every topic's revision notes in one place. The full notes are at /notes. */
export default async function RevisionNotesPage() {
  const courses = await getRevisionNotes();
  return (
    <div className="study-wrap pb-20 pt-10 text-slate-900 sm:pt-12">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="study-title">Revision notes</h1>
          <p className="mt-3 text-slate-600">One short page for each topic, for going over what you’ve already learnt.</p>
        </div>
        <LessonLinks name="More notes" className="" links={[{ label: "Full notes", href: "/notes" }]} />
      </div>
      <RevisionList courses={courses} />
    </div>
  );
}
