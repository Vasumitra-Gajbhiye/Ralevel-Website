import { enforceSameOrigin } from "@/lib/csrf";
import { saveReviews } from "@/lib/flashcards/progress";
import { getAuthSession } from "@/lib/getAuthSession";
import { enforceRateLimit } from "@/lib/rateLimit";
import { recordActivity } from "@/lib/study/activity";
import { resolveTimeZone } from "@/lib/study/settings";
import { reviewsInputSchema } from "@/lib/validation/flashcards";
import { NextResponse } from "next/server";

/** Saves a batch of ratings from the study screen. */
export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save your progress" }, { status: 401 });
  }
  const csrfError = enforceSameOrigin(req);
  if (csrfError) return csrfError;
  const rlError = await enforceRateLimit(
    req,
    "flashcard-reviews",
    { limit: 60, windowSec: 60 },
    session.userId,
  );
  if (rlError) return rlError;

  const parsed = reviewsInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reviews" }, { status: 400 });
  }
  const userId = session.userData.id;
  let landed: Date[];
  try {
    landed = await saveReviews(userId, parsed.data.reviews);
  } catch (error) {
    console.error("Saving flashcard reviews failed:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
  // The ratings are safe by now. Losing a few counts is better than the
  // browser sending them again, so this can't fail the request.
  try {
    const timeZone = await resolveTimeZone(userId, parsed.data.timeZone);
    await recordActivity(userId, "cards", landed, timeZone);
  } catch (error) {
    console.error("Recording study activity failed:", error);
  }
  return NextResponse.json({ ok: true });
}
