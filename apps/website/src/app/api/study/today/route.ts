import { countDue } from "@/lib/flashcards/progress";
import { getNextDue } from "@/lib/flashcards/stats";
import { getAuthSession } from "@/lib/getAuthSession";
import { getToday } from "@/lib/study/activity";
import type { TodayResponse } from "@/lib/study/types";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** The streak, today's goal and what's due, for the end of a session. */
export async function GET() {
  const session = await getAuthSession();
  if (!session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const userId = session.userData.id;
  try {
    const now = new Date();
    const [today, dueNow, nextDue] = await Promise.all([
      getToday(userId, now),
      countDue(userId),
      getNextDue(userId, now),
    ]);
    const body: TodayResponse = {
      streak: today.streak,
      studiedToday: today.studiedToday,
      goal: today.goal,
      doneToday: today.doneToday,
      dueNow,
      nextDue: nextDue?.toISOString() ?? null,
    };
    return NextResponse.json(body, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Reading today's study failed:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
