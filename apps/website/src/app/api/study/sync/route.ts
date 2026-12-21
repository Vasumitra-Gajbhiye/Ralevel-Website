import { practiceEntries } from "@/lib/course/practice/bank";
import { enforceSameOrigin } from "@/lib/csrf";
import { getAuthSession } from "@/lib/getAuthSession";
import { enforceRateLimit } from "@/lib/rateLimit";
import { studyNow } from "@/lib/study/clock-server";
import { resolveTimeZone } from "@/lib/study/settings";
import { applyOps, readSnapshot, syncSchema } from "@/lib/study/sync-server";
import { NextResponse } from "next/server";

/**
 * Saves changes made on a device to the signed-in student's account, and
 * returns the account's copy when asked. Sending the same changes again is safe.
 */
export async function POST(req: Request) {
  // Accounts only hold study while the pilot is on.
  if (!practiceEntries().length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const session = await getAuthSession();
  if (!session) return NextResponse.json({ error: "Sign in to save your study" }, { status: 401 });
  const denied =
    enforceSameOrigin(req) ?? (await enforceRateLimit(req, "study-sync", { limit: 120, windowSec: 60 }, session.userId));
  if (denied) return denied;

  const parsed = syncSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid changes" }, { status: 400 });
  const { account, ops, pull, timeZone } = parsed.data;
  // The page was opened by someone who has since signed out.
  if (account !== session.userId) return NextResponse.json({ error: "Signed in as someone else" }, { status: 409 });

  const userId = session.userData.id;
  try {
    if (ops.length) await applyOps(userId, ops, await resolveTimeZone(userId, timeZone), await studyNow());
    return NextResponse.json(pull ? { snapshot: await readSnapshot(userId) } : { ok: true }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Saving study to an account failed:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
