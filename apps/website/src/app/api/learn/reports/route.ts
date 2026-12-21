import { enforceSameOrigin } from "@/lib/csrf";
import { reportInputSchema } from "@/lib/course/reports";
import { findEntry } from "@/lib/course/registry";
import { liveCourse } from "@/lib/course/content/live";
import { pilotEntry } from "@/lib/course/pilot";
import connectDB from "@/lib/mongodb";
import { physicsPilotEnabled } from "@/lib/physics9702/pilot";
import { enforceRateLimit } from "@/lib/rateLimit";
import LessonReport from "@/models/lessonReport";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

// Counted by address, and a whole school can share one.
const LIMIT = { limit: 20, windowSec: 10 * 60 };

const deleteSchema = z.object({ id: z.string().uuid() }).strict();

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const course = typeof body?.course === "string" ? findEntry(body.course) : null;
  if (!course || !pilotEntry(course.edition)) return notFound();

  const csrfError = enforceSameOrigin(req);
  if (csrfError) return csrfError;

  const rlError = await enforceRateLimit(req, "lesson-report", LIMIT);
  if (rlError) return rlError;

  const parsed = reportInputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid report" }, { status: 400 });
  const input = parsed.data;

  const plan = course.associations.lessons.find((lesson) => lesson.topicId === input.topicId);
  if (!plan?.sections.some((section) => section.id === input.section)) {
    return NextResponse.json({ error: "Unknown section" }, { status: 400 });
  }

  if (input.question) {
    const { banks } = await liveCourse(course);
    const known = banks
      .flatMap((bank) => bank.questions)
      .some((q) => q.id === input.question && q.revision === input.revision && q.topicId === input.topicId);
    if (!known) return NextResponse.json({ error: "Unknown question" }, { status: 400 });
  }

  await connectDB();
  const publicId = randomUUID();
  await LessonReport.create({ ...input, publicId, status: "open" });
  return NextResponse.json({ id: publicId }, { status: 201 });
}

export async function DELETE(req: Request) {
  const pilotOn = physicsPilotEnabled({
    board: "cambridge",
    level: "as-level",
    subject: "physics",
    code: "9702",
    examYear: 2027,
  });
  if (!pilotOn) return notFound();

  const csrfError = enforceSameOrigin(req);
  if (csrfError) return csrfError;

  const rlError = await enforceRateLimit(req, "lesson-report-withdraw", LIMIT);
  if (rlError) return rlError;

  const parsed = deleteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid report" }, { status: 400 });

  await connectDB();
  await LessonReport.deleteOne({ publicId: parsed.data.id });
  return NextResponse.json({ ok: true });
}
