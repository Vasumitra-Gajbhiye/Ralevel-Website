import CardRow from "@/components/resources/CardRow";
import FeaturedCard from "@/components/resources/FeaturedCard";
import Library from "@/components/study/Library";
import { getCachedResourcesHomepage } from "@/lib/data/resources-homepage";
import { getStudySubjects } from "@/lib/data/study";
import { getUserProfile } from "@/lib/data/user-profile";
import { matchProfileSubjects } from "@/lib/resource-subject-match";
import Link from "next/link";

export const metadata = { title: "A Level resources by subject | r/alevel" };
export default async function Resources() {
  const [subjects, homepage, profile] = await Promise.all([
    getStudySubjects(),
    getCachedResourcesHomepage(),
    getUserProfile(),
  ]);
  const priority = matchProfileSubjects(
    [...(profile?.subjectsA2 ?? []), ...(profile?.subjectsAS ?? [])],
    subjects,
  );
  return (
    <div className="study-wrap py-12">
      <h1 className="study-title">Resources</h1>
      <p className="mb-7 mt-3 text-slate-600">
        Bookmark a subject to keep it at the top on this device.{" "}
        {profile && (
          <Link className="text-sky-700 underline" href="/profile">
            Edit profile subjects
          </Link>
        )}
      </p>
      <Library
        subjects={subjects}
        priority={[...priority, ...homepage.popularSlugs]}
      />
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
