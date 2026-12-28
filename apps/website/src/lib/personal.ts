import { NextResponse } from "next/server";

/** A signed-in student's own data. No cache may keep it, in the browser or on the way. */
export const personalJson = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
