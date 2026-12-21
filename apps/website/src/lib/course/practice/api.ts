import "server-only";

import { enforceSameOrigin } from "@/lib/csrf";
import { enforceRateLimit } from "@/lib/rateLimit";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { CourseEntry } from "../registry";
import { isSectionId } from "../urls";
import { practiceEntry } from "./bank";

// Shared by the practice routes. They store nothing and never learn who is
// asking: answers and results stay on the student's device.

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

const noStore = { headers: { "Cache-Control": "no-store" } };

export function practiceRoute<S extends z.ZodType<{ course: string }>>(
  schema: S,
  respond: (entry: CourseEntry, input: z.infer<S>) => { status?: number; body: unknown },
) {
  return async function POST(req: Request) {
    const raw = await req.json().catch(() => null);
    const entry = typeof raw?.course === "string" ? practiceEntry(raw.course) : null;
    if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const denied = enforceSameOrigin(req) ?? (await enforceRateLimit(req, "practice", LIMIT));
    if (denied) return denied;

    const parsed = schema.safeParse(raw);
    if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const { status = 200, body } = respond(entry, parsed.data);
    return NextResponse.json(body, { status, ...noStore });
  };
}
