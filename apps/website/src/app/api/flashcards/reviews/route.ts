import { enforceSameOrigin } from "@/lib/csrf";
import { saveReviews } from "@/lib/flashcards/progress";
import { getAuthSession } from "@/lib/getAuthSession";
import { enforceRateLimit } from "@/lib/rateLimit";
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
  try {
    await saveReviews(session.userData.id, parsed.data.reviews);
  } catch (error) {
    console.error("Saving flashcard reviews failed:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
