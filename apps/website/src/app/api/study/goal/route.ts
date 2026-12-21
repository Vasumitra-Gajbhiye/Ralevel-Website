import { enforceSameOrigin } from "@/lib/csrf";
import { getAuthSession } from "@/lib/getAuthSession";
import { enforceRateLimit } from "@/lib/rateLimit";
import { setDailyGoal } from "@/lib/study/settings";
import { goalInputSchema } from "@/lib/validation/study";
import { NextResponse } from "next/server";

/** Changes the student's daily goal. */
export async function PUT(req: Request) {
  const session = await getAuthSession();
  if (!session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const csrfError = enforceSameOrigin(req);
  if (csrfError) return csrfError;
  const rlError = await enforceRateLimit(
    req,
    "study-goal",
    { limit: 20, windowSec: 60 },
    session.userId,
  );
  if (rlError) return rlError;

  const parsed = goalInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Pick 10, 20, 50 or 100 cards" }, { status: 400 });
  }
  try {
    await setDailyGoal(session.userData.id, parsed.data.goal, parsed.data.timeZone);
  } catch (error) {
    console.error("Saving the daily goal failed:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
  return NextResponse.json({ goal: parsed.data.goal });
}
