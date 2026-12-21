import StudyModeCards from "@/components/learn/StudyModeCards";
import StudySearch from "@/components/study/StudySearch";
import { LinkList } from "@/components/study/Library";
import { getStudyCatalogue } from "@/lib/data/study";
import Link from "next/link";

export const metadata = { title: "Learn | r/alevel" };
export default async function Learn() {
  const catalogue = await getStudyCatalogue();
  const courses = new Map(
    catalogue.topics.map((t) => {
      const href = t.href.split("/").slice(0, 6).join("/");
      return [href, { href, title: t.detail, detail: "Browse chapters" }];
    }),
  );
  return (
    <div className="study-wrap space-y-9 py-12">
      <h1 className="study-title">Learn</h1>
      <StudySearch catalogue={catalogue} />
      <StudyModeCards />
      {!!courses.size && (
        <section>
          <h2 className="study-section mb-4">Courses by exam board</h2>
          <LinkList items={[...courses.values()]} />
        </section>
      )}
      <Link
        className="inline-block font-medium text-sky-700 hover:underline"
        href="/resources"
      >
        Browse all subjects →
      </Link>
    </div>
  );
}
