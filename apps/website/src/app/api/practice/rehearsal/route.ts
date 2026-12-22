import { rehearsalView } from "@/lib/physics9702/rehearsal/view";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Local pilot only. Says which database and which lesson and question versions
 * this site is serving, so `pnpm pilot:preflight --url` can compare them with
 * the database. Names and numbers only: no address, key or person.
 */
export async function GET() {
  const view = await rehearsalView();
  if (!view) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
