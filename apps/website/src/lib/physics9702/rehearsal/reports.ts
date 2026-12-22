// For the person running a rehearsal: the reports in its database, and a way
// to delete them when a participant's browser can no longer do it (the
// profile was deleted, or its receipts could not be read).
//
// A report holds nothing that says who sent it: no profile code, no account,
// no address. So a lost report cannot be looked up by participant. It is found
// by its reference (shown to the sender when it was sent) or by where and when
// it was sent, and if neither is known the only complete answer is to remove
// every report in the rehearsal database. The words typed are never printed.

import { connectRehearsal } from "./seed";
import type { RehearsalTarget } from "./target";

export type ReportRow = { reference: string; id: string; section: string; question: string | null; category: string; hasNote: boolean; sent: string; status: string };

const REFERENCE = /^[0-9a-f]{8}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type Stored = { publicId: string; section: string; question?: string; category: string; note?: string; createdAt?: Date; status?: string };

export function toRow(r: Stored): ReportRow {
  return {
    reference: r.publicId.slice(0, 8),
    id: r.publicId,
    section: r.section,
    question: r.question ?? null,
    category: r.category,
    hasNote: !!r.note,
    sent: r.createdAt ? r.createdAt.toISOString() : "unknown",
    status: r.status ?? "open",
  };
}

/** Which reports these words name: full IDs, or the eight-character reference the sender was shown. */
/**
 * `absent` are full IDs that no stored report has: the report never arrived, or is already gone. They are
 * not an error, because the browser lists the ID of a report it could not confirm as sent.
 */
export function matchReports(rows: readonly { id: string }[], wanted: readonly string[]): { ids: string[]; absent: string[]; unknown: string[]; ambiguous: string[] } {
  const out = { ids: [] as string[], absent: [] as string[], unknown: [] as string[], ambiguous: [] as string[] };
  for (const raw of wanted) {
    const word = raw.trim().toLowerCase();
    const hits = UUID.test(word) ? rows.filter((r) => r.id === word) : REFERENCE.test(word) ? rows.filter((r) => r.id.startsWith(word)) : [];
    if (hits.length === 1) out.ids.push(hits[0].id);
    else if (hits.length > 1) out.ambiguous.push(raw);
    else if (UUID.test(word)) out.absent.push(word);
    else out.unknown.push(raw);
  }
  out.ids = [...new Set(out.ids)];
  out.absent = [...new Set(out.absent)];
  return out;
}

export async function listReports(target: RehearsalTarget): Promise<ReportRow[]> {
  await connectRehearsal(target);
  const { default: LessonReport } = await import("@/models/lessonReport");
  const rows = await LessonReport.find({}).sort({ createdAt: 1 }).lean<Stored[]>();
  return rows.map(toRow);
}

export type Removed = { asked: number; removed: number; left: number; absent: string[]; unknown: string[]; ambiguous: string[] };

/**
 * Deletes the named reports, or all of them, and reads the database back.
 * Each ID is also written down as withdrawn, as the site does, so that a
 * report still on its way is refused when it arrives.
 */
export async function removeReports(target: RehearsalTarget, which: { all: true } | { wanted: readonly string[] }): Promise<Removed> {
  const rows = await listReports(target);
  const { default: LessonReport } = await import("@/models/lessonReport");
  const { default: ReportWithdrawal } = await import("@/models/reportWithdrawal");
  const match = "all" in which ? { ids: rows.map((r) => r.id), absent: [], unknown: [], ambiguous: [] } : matchReports(rows, which.wanted);
  // Nothing is removed on a request that is partly unclear: the person asking checks the list first.
  if (match.unknown.length || match.ambiguous.length) return { asked: match.ids.length, removed: 0, left: rows.length, absent: match.absent, unknown: match.unknown, ambiguous: match.ambiguous };
  // An ID with no report is marked as withdrawn all the same: the report may still be on its way.
  const marked = [...match.ids, ...match.absent];
  if (marked.length) {
    const at = new Date();
    await ReportWithdrawal.bulkWrite(marked.map((publicId) => ({ updateOne: { filter: { publicId }, update: { $set: { at } }, upsert: true } })));
  }
  const { deletedCount } = match.ids.length ? await LessonReport.deleteMany({ publicId: { $in: match.ids } }) : { deletedCount: 0 };
  // A report that arrived after its withdrawal and was not cleared then (the site stopped part way) goes now.
  const withdrawn = (await ReportWithdrawal.find({}).select("publicId").lean<{ publicId: string }[]>()).map((w) => w.publicId);
  if (withdrawn.length) await LessonReport.deleteMany({ publicId: { $in: withdrawn } });
  return { asked: match.ids.length, removed: deletedCount, left: await LessonReport.countDocuments({}), absent: match.absent, unknown: [], ambiguous: [] };
}

export function printReports(rows: readonly ReportRow[]): void {
  console.log(`${rows.length} ${rows.length === 1 ? "report" : "reports"} in this rehearsal database. Nothing here says who sent one, and the words typed are not shown.\n`);
  for (const r of rows) {
    console.log(`${r.reference}  ${r.sent}  ${r.section}${r.question ? ` · ${r.question}` : ""}  ${r.category}  ${r.hasNote ? "has typed words" : "no typed words"}  ${r.status}`);
  }
  if (rows.length) console.log("\nRemove one: --remove <reference>  ·  Remove all: --remove-all  (both need --disposable)");
}
