import { getCachedHomepageTeamMembers } from "@/lib/data/team";
import AboutUs from "@/app/(home)/ui/about-us";
import JoinBanner from "@/app/(home)/ui/join-banner.client";
import OurProgress from "@/app/(home)/ui/our-progress";
import OurTeam from "@/app/(home)/ui/our-team";

export const metadata = { title: "About r/alevel" };

export default async function About() {
  const homepageTeam = await getCachedHomepageTeamMembers();

  return (
    <div>
      <AboutUs />
      <OurProgress />
      <OurTeam members={homepageTeam} />
      <section className="study-wrap py-12">
        <h2 className="study-section">Talk to us</h2>
        <div className="mt-4 flex flex-wrap gap-5 text-sm font-medium text-sky-700">
          <a
            className="hover:underline"
            href="https://discord.com/users/1058932081629069363"
          >
            Vasumitra on Discord
          </a>
          <a
            className="hover:underline"
            href="https://discord.com/users/503876266844356628"
          >
            Jake on Discord
          </a>
          <a
            className="hover:underline"
            href="https://www.reddit.com/user/VasumitraGajbhiye/"
          >
            Vasumitra on Reddit
          </a>
        </div>
      </section>
      <JoinBanner />
    </div>
  );
}
