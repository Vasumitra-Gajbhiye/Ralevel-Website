import CardRow from "@/components/resources/CardRow";
import FeaturedCard from "@/components/resources/FeaturedCard";
import ResourceLibrary from "@/components/study/ResourceLibrary";
import { getCachedResourcesHomepage } from "@/lib/data/resources-homepage";
import { getStudySubjects } from "@/lib/data/study";

export const metadata = { title: "A Level resources by subject | r/alevel" };

// The same page for everyone. ResourceLibrary puts a signed-in student's own subjects first in the browser.
export const revalidate = 300;

export default async function Resources() {
  const [subjects, homepage] = await Promise.all([getStudySubjects(), getCachedResourcesHomepage()]);
  return (
    <div className="study-wrap py-12">
      <h1 className="study-title">Resources</h1>
      <ResourceLibrary subjects={subjects} popular={homepage.popularSlugs} />
      {homepage.featured.length > 0 && (
        <div className="mt-12">
          <CardRow title="Featured">
            {homepage.featured.map((card, i) => (
              <FeaturedCard key={i} card={card} />
            ))}
          </CardRow>
        </div>
      )}
    </div>
  );
}
