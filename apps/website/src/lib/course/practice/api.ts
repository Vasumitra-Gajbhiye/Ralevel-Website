import "server-only";

import { enforceSameOrigin } from "@/lib/csrf";
import { getAuthSession } from "@/lib/getAuthSession";
import { enforceRateLimit } from "@/lib/rateLimit";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { LiveCourse } from "../content/build";
import { isSectionId } from "../urls";
import { markingCourse, practiceCourse, practiceEntry } from "./bank";

// Shared by the practice routes. A guest's answers are marked and forgotten:
// they stay on the student's device. Only a request naming the signed-in
// account stores anything.

/** Counted by address, and a whole school can share one. */
const LIMIT = { limit: 1500, windowSec: 10 * 60 };

export const id = z.string().max(64).refine(isSectionId, "Unknown question");
export const ids = z.array(id).max(400);
export const course = z.string().min(1).max(100);
export const explicitEdition = z.boolean().optional();
export const ref = z
  .object({
    id,
    revision: z.number().int().min(1).max(100000),
    order: z.array(z.string().max(4)).max(6).optional(),
  })
  .strict();

/** The browser's idea of who is signed in. Checked against the session before anything is read or saved. */
export const account = z.string().max(100).optional();

/** The UserData ID for a request, or null for a guest or after switching account. */
export async function studentFor(account: string | undefined): Promise<string | null> {
  if (!account) return null;
  const session = await getAuthSession();
  return session?.userId === account ? session.userData.id : null;
}

const noStore = { headers: { "Cache-Control": "no-store" } };

type Answer = { status?: number; body: unknown };

export function practiceRoute<S extends z.ZodType<{ course: string }>>(
  schema: S,
  respond: (entry: LiveCourse, input: z.infer<S>) => Answer | Promise<Answer>,
  /** `marking` reads what is withdrawn from the database now, not from what the site remembers. */
  { marking = false }: { marking?: boolean } = {},
) {
  return async function POST(req: Request) {
    const raw = await req.json().catch(() => null);
    const known = typeof raw?.course === "string" && practiceEntry(raw.course);
    if (!known) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const denied = enforceSameOrigin(req) ?? (await enforceRateLimit(req, "practice", LIMIT));
    if (denied) return denied;

    const parsed = schema.safeParse(raw);
    if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const entry = (await (marking ? markingCourse : practiceCourse)(known.edition.key))!;
    const { status = 200, body } = await respond(entry, parsed.data);
    return NextResponse.json(body, { status, ...noStore });
  };
}
