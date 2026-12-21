import { practiceEntries } from "@/lib/course/practice/bank";
import { CLOCK_COOKIE, parseDays } from "@/lib/study/clock";
import { NextResponse } from "next/server";

/**
 * Local pilot only. /api/practice/clock?days=1 shows practice and Dashboard as
 * they will be tomorrow. days=0 goes back to today.
 */
export function GET(req: Request) {
  if (!practiceEntries().length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const days = parseDays(new URL(req.url).searchParams.get("days"));
  // Relative, so it stays on whichever local address was used.
  const res = new NextResponse(null, { status: 307, headers: { Location: "/dashboard", "Cache-Control": "no-store" } });
  if (days) res.cookies.set(CLOCK_COOKIE, String(days), { path: "/", sameSite: "lax" });
  else res.cookies.delete(CLOCK_COOKIE);
  return res;
}
