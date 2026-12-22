import { enforceSameOrigin } from "@/lib/csrf";
import { reportInputSchema } from "@/lib/course/reports";
import { findEntry } from "@/lib/course/registry";
import { liveCourse } from "@/lib/course/content/live";
import { pilotEntry } from "@/lib/course/pilot";
import { reportMode } from "@/lib/course/report-policy";
import connectDB from "@/lib/mongodb";
import { physicsPilotEnabled } from "@/lib/physics9702/pilot";
import { enforceRateLimit } from "@/lib/rateLimit";
import LessonReport from "@/models/lessonReport";
import ReportWithdrawal from "@/models/reportWithdrawal";
import { createHash, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

// Counted by address, and a whole school can share one.
const LIMIT = { limit: 20, windowSec: 10 * 60 };

const deleteSchema = z.union([z.object({ id: z.string().uuid() }).strict(), z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict()]);

/** The same ID always gives the same key. Twelve bytes of a hash: the ID is random, so nothing can be read from it. */
const reportKey = (publicId: string) => new mongoose.Types.ObjectId(createHash("sha256").update(`lesson-report:${publicId}`).digest().subarray(0, 12));

const withdrawn = () => NextResponse.json({ error: "This report was withdrawn before it arrived, so it was not stored.", code: "withdrawn" }, { status: 409 });

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const course = typeof body?.course === "string" ? findEntry(body.course) : null;
  if (!course || !pilotEntry(course.edition)) return notFound();

  const csrfError = enforceSameOrigin(req);
  if (csrfError) return csrfError;

  // Decided here and not by the page: a request typed by hand is refused too, before anything is read or stored.
  const mode = reportMode();
  if (mode === "off") {
    return NextResponse.json({ error: "Reports are switched off for this session. Tell the person running it instead.", code: "reports-off" }, { status: 403 });
  }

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

  // In a rehearsal the sender's browser makes the ID and keeps its receipt before sending.
  // A request without one could never be withdrawn by its sender, so it is refused.
  const { id: given, ...report } = input;
  if (mode === "receipts" && !given) {
    return NextResponse.json({ error: "This report has no receipt, so it was not stored.", code: "receipt-needed" }, { status: 400 });
  }
  const publicId = (given ?? randomUUID()).toLowerCase();

  await connectDB();
  // Withdrawn while this request was still on its way: never store it.
  if (await ReportWithdrawal.exists({ publicId })) return withdrawn();
  // The same report sent again, after an answer that never arrived. Nothing is stored twice.
  if (await LessonReport.exists({ publicId })) return NextResponse.json({ id: publicId, already: true }, { status: 200 });

  // A report with an ID from its sender is filed under a key worked out from that ID, so the database
  // itself refuses a second copy of one request, even two that arrive at the same moment.
  try {
    await LessonReport.create({ ...report, ...(given ? { _id: reportKey(publicId) } : {}), publicId, status: "open" });
  } catch (error) {
    if ((error as { code?: number } | null)?.code !== 11000) throw error;
    if (await ReportWithdrawal.exists({ publicId })) return withdrawn();
    return NextResponse.json({ id: publicId, already: true }, { status: 200 });
  }
  // A withdrawal that landed while this was being written wins, whichever came first.
  if (await ReportWithdrawal.exists({ publicId })) {
    // The sender has already been told it is gone and has dropped its receipt, so this must not be left behind.
    for (let tries = 0; tries < 3; tries++) {
      await LessonReport.deleteMany({ publicId }).catch(() => null);
      if (!(await LessonReport.exists({ publicId }).catch(() => true))) break;
    }
    return withdrawn();
  }
  return NextResponse.json({ id: publicId }, { status: 201 });
}

/**
 * Deletes any report that is marked withdrawn and is still stored. That can only be one that arrived
 * after its withdrawal and was not cleared then, because the site stopped part way. Every withdrawal
 * and the operator's command run this, so such a report does not outlast the next of either.
 */
async function sweepWithdrawn() {
  const marks = await ReportWithdrawal.find({}).select("publicId").limit(5000).lean<{ publicId: string }[]>();
  if (marks.length) await LessonReport.deleteMany({ publicId: { $in: marks.map((m) => m.publicId) } });
}

/** Longer than any request can be on its way. */
const KEEP_WITHDRAWALS_MS = 24 * 60 * 60 * 1000;

/**
 * Withdraws reports by the IDs their sender holds: `{ id }` for one, or
 * `{ ids }` for up to 100. Works even while new reports are switched off, so
 * an earlier one can always be taken back. Each ID is first written down as
 * withdrawn, so a report still on its way is refused when it arrives. The
 * answer says which are gone, read back from the database after the delete.
 * An ID that never reached the database is "gone" too.
 */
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
  const one = "id" in parsed.data;
  const ids = [...new Set(("id" in parsed.data ? [parsed.data.id] : parsed.data.ids).map((id) => id.toLowerCase()))];

  await connectDB();
  const at = new Date();
  await ReportWithdrawal.bulkWrite(ids.map((publicId) => ({ updateOne: { filter: { publicId }, update: { $set: { at } }, upsert: true } })));
  const { deletedCount } = await LessonReport.deleteMany({ publicId: { $in: ids } });
  await sweepWithdrawn().catch(() => null);
  const left = new Set((await LessonReport.find({ publicId: { $in: ids } }).select("publicId").lean<{ publicId: string }[]>()).map((r) => r.publicId));
  await ReportWithdrawal.deleteMany({ at: { $lt: new Date(at.getTime() - KEEP_WITHDRAWALS_MS) } }).catch(() => null);

  if (one) {
    if (left.size) return NextResponse.json({ error: "Couldn’t withdraw it", gone: false }, { status: 500 });
    return NextResponse.json({ ok: true, removed: deletedCount, gone: true });
  }
  return NextResponse.json({ ok: left.size === 0, removed: deletedCount, gone: ids.filter((id) => !left.has(id)), left: [...left] });
}
