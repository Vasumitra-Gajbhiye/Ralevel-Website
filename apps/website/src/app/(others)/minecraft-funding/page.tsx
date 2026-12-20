import { MINECRAFT_CAMPAIGN_NAME } from "@/lib/minecraftCampaign";
import connectDB from "@/lib/mongodb";
import { Campaign } from "@/models/Campaign";
import FundPageClient from "./FundPageClient";

export default async function Page() {
  await connectDB();

  // Fetch or initialize campaign data
  let campaign = await Campaign.findOne({ name: MINECRAFT_CAMPAIGN_NAME });
  if (!campaign) {
    campaign = await Campaign.create({
      name: MINECRAFT_CAMPAIGN_NAME,
      raised: 0,
      goal: 1000,
    });
  }

  return (
    <FundPageClient
      initialRaised={campaign.raised}
      goal={campaign.goal}
      noContributors={campaign.noContributors}
    />
  );
}
