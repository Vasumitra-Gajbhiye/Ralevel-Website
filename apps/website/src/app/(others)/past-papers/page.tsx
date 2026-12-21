import Library from "@/components/study/Library";
import { getStudySubjects } from "@/lib/data/study";

export const metadata = {
  title: "A Level past papers by subject, board and year | r/alevel",
};
export default async function Papers() {
  const subjects = await getStudySubjects();
  return (
    <div className="study-wrap py-12">
      <h1 className="study-title">Past papers</h1>
      <p className="mb-7 mt-3 text-slate-600">
        Choose your exam board and year, then open a subject.
      </p>
      <Library subjects={subjects} mode="papers" />
    </div>
  );
}
