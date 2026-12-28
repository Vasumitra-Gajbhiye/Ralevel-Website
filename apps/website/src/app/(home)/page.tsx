import HomeNext from "@/components/study/HomeNext";
import StudyModeCards from "@/components/learn/StudyModeCards";
import SubjectGrid from "@/components/study/SubjectGrid";
import { getCourses } from "@/lib/course/catalogue";
import { practiceEntries } from "@/lib/course/practice/bank";
import { getStudyCatalogue } from "@/lib/data/study";
import { getCachedResourcesHomepage } from "@/lib/data/resources-homepage";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";
import Hero from "./ui/hero";

export const metadata = {
  title: "Free A Level revision notes, past papers and flashcards | r/alevel",
};

export default async function Home() {
  const [catalogue, homepage, courses] = await Promise.all([
    getStudyCatalogue(),
    getCachedResourcesHomepage(),
    getCourses(),
  ]);
  const [practice] = practiceEntries();
  return (
    <div className="study-wrap pb-20 pt-6 text-slate-900 sm:pt-8">
      <Hero catalogue={catalogue} />
      <div className="mt-5">
        <StudyModeCards />
      </div>
      <HomeNext
        course={practice?.edition.key}
        topics={Object.fromEntries(
          (practice?.edition.chapters ?? []).flatMap((chapter) => chapter.topics.map((topic) => [topic.id, `${topic.id} ${topic.title}`])),
        )}
      />
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="study-section">Subjects</h2>
          <Link
            href="/resources"
            className="flex min-h-11 items-center gap-2 text-sm font-medium text-sky-700 hover:underline"
          >
            View all {catalogue.subjects.length || ""} <PiArrowRightBold aria-hidden size={16} />
          </Link>
        </div>
        <SubjectGrid
          subjects={catalogue.subjects}
          priority={homepage.popularSlugs}
          // Only a course with a verified syllabus takes over its subject's tile.
          courses={courses.filter((course) => course.years)}
          home
        />
      </section>
    </div>
  );
}
