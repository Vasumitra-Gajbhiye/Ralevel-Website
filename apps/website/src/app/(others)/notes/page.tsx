import Library from "@/components/study/Library";
import { getStudySubjects, getStudyTopics } from "@/lib/data/study";

export const metadata = { title: "A Level revision notes | r/alevel" };
export default async function Notes() {
  const [subjects, topics] = await Promise.all([
    getStudySubjects(),
    getStudyTopics(),
  ]);
  return (
    <div className="study-wrap py-12">
      <h1 className="study-title">Revision notes</h1>
      <p className="mb-7 mt-3 text-slate-600">
        Browse a subject collection or search for a specific topic.
      </p>
      <Library subjects={subjects} mode="notes" topics={topics} />
    </div>
  );
}
