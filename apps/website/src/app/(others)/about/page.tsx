import { getCachedHomepageTeamMembers } from "@/lib/data/team";
import AboutUs from "@/app/(home)/ui/about-us";
import JoinBanner from "@/app/(home)/ui/join-banner.client";
import OurProgress from "@/app/(home)/ui/our-progress";
import OurTeam from "@/app/(home)/ui/our-team";

export default async function About() {
  const homepageTeam = await getCachedHomepageTeamMembers();

  return (
    <div>
      <AboutUs />
      <OurProgress />
      <OurTeam members={homepageTeam} />
      <JoinBanner />
    </div>
  );
}
