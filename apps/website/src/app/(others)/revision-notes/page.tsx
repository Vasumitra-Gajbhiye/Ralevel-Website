import RevisionNotes from "@/components/study/RevisionNotes";
import { getRevisionNotes } from "@/lib/course/catalogue";
import { building, keepBriefly } from "@/lib/data-cache";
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

/**
 * Every topic's revision notes in one place. The full notes are at /notes. Kept for as long as the reviewed lessons it
 * lists (lib/course/cache), and dropped when one is approved or hidden. While the course is switched off, ./off is shown.
 */
export default async function RevisionNotesPage() {
  const courses = await getRevisionNotes();
  if (building() || !courses.length) await keepBriefly();
  return <RevisionNotes courses={courses} />;
}
