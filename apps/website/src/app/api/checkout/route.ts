import { getAuthSession } from "@/lib/getAuthSession";
import { MINECRAFT_SEASON } from "@/lib/minecraftCampaign";
import { getStripeServer } from "@/lib/stripe";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const stripe = getStripeServer();
    const session = await getAuthSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { amount, tierLabel } = await req.json();
    const siteUrl = (process.env.NEXT_PUBLIC_URL ?? "").replace(/\/+$/, "");

    const checkoutSession = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `r/alevel Minecraft Season ${MINECRAFT_SEASON}: ${
                tierLabel || "Custom Contribution"
              }`,
            },
            unit_amount: amount * 100, // Stripe expects cents
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${siteUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/canceled`,
      metadata: {
        userEmail: session.user.email!,
        tierLabel: tierLabel || "Custom Contribution",
        amount: amount.toString(),
      },
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
