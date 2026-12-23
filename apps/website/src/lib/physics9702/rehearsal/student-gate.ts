// The gate a session with students must pass, kept apart from the internal QA
// preflight. The preflight passes on unreviewed drafts, because trying the
// lesson internally is its purpose. This one fails unless everything the site
// can see is in place.
//
// It can never say "go". What matters most cannot be read from a database: a
// named, qualified Physics teacher's review, the owner's consent and retention
// decisions, a signed protocol. No account role, flag, seed record or file is
// taken as that evidence. Those rows are always printed as pending, and the
// command's exit code is never 0.

import type { CheckResult, Facts } from "./checks";
import type { Manifest } from "./manifest";
import type { RehearsalTarget } from "./target";

export type GateRow = { id: string; title: string; status: "met" | "blocked" | "pending"; detail: string };

/** Pure. `qa` is the internal preflight's own result for the same database. */
export function studentGate(f: Facts, qa: readonly CheckResult[], manifest: Pick<Manifest, "digest" | "items">): GateRow[] {
  const out: GateRow[] = [];
  const need = (id: string, title: string, ok: boolean, good: string, bad: string) => out.push({ id, title, status: ok ? "met" : "blocked", detail: ok ? good : bad });
  const pending = (id: string, title: string, detail: string) => out.push({ id, title, status: "pending", detail });

  const failed = qa.filter((r) => r.status === "fail");
  need("qa", "The internal QA check has no failure", failed.length === 0, "Nothing failed.", `Failed: ${failed.map((r) => r.title).join("; ")}.`);

  const sections = f.lesson?.served ?? [];
  const drafts = sections.filter((s) => !s.approved).map((s) => `${s.id} r${s.revision}`);
  const planned = f.lesson?.planned.length ?? 0;
  need(
    "sections",
    "Every lesson section served is approved in the site",
    planned > 0 && sections.length === planned && drafts.length === 0,
    `All ${sections.length}.`,
    sections.length < planned || !planned ? `Only ${sections.length} of ${planned} sections are served.` : `Unapproved drafts: ${drafts.join(", ")}.`,
  );
  const q = f.questions;
  need(
    "questions",
    "Every question served is approved in the site",
    !!q && q.current > 0 && q.approved === q.current,
    `All ${q?.current ?? 0}.`,
    q ? `${q.current - q.approved} of ${q.current} are unapproved drafts.` : "No questions are served.",
  );

  need(
    "smaller",
    "Every smaller step served is approved",
    !!q && q.smallerDrafts.length === 0,
    q?.smaller ? `All ${q.smaller}.` : "None served.",
    q ? `Unapproved drafts: ${q.smallerDrafts.join(", ")}. They are approved in the code, not in the site: record the review there, or take them out.` : "Not known: no questions are served.",
  );

  const p = f.points;
  need(
    "points",
    "Every syllabus point is ready, by the staff page's own count",
    p.total > 0 && p.pilotReady === p.total,
    `All ${p.total}: approved, checked by an account that didn’t write it, nothing being changed, no open report.`,
    `${p.pilotReady} of ${p.total}. Not ready: ${p.blocked.map((line) => line.split(" ")[0]).join(", ") || "none listed"}. The staff coverage page says why for each.`,
  );
  need(
    "reports",
    "No open report from “Report an issue”",
    f.reports.open === 0 && p.openReports === 0,
    "None open.",
    `${Math.max(f.reports.open, p.openReports)} open. Each must be read and closed by staff, for a stated reason, before a session.`,
  );
  need(
    "marking",
    "Every typed number is marked by a stated rule",
    !!q && q.oldMarking.length === 0,
    `All ${q?.numeric ?? 0}.`,
    `Still marked “right within a range”: ${q?.oldMarking.join(", ") ?? "unknown"}.`,
  );
  need(
    "older-revisions",
    "No saved answer was marked against a replaced version",
    f.olderRevisions.answers === 0,
    "None.",
    `${f.olderRevisions.answers} saved answer(s), on ${f.olderRevisions.questions.join(", ")}. Start participants in a database and profiles that hold none.`,
  );
  if (f.otherAccounts) {
    pending("accounts", "Every account besides the fixture's belongs to staff", `${f.otherAccounts} other account(s) in this database. Only a person can confirm each is a member of staff: a participant never signs in.`);
  } else {
    need("accounts", "No account besides the fixture's", true, "Only the two synthetic students.", "");
  }

  const session = qa.find((r) => r.id === "site-session");
  if (session?.status === "pass") need("session", "The running site is guest-only and stores no report", true, session.detail, "");
  else pending("session", "The running site is guest-only and stores no report", session ? `${session.detail} Only the owner's written decision makes this right for participants.` : "No running site was checked. Add --url with the site's address on this computer.");

  const about = `the ${manifest.items.length} versions with digest ${manifest.digest}`;
  pending("teacher", "A named, qualified Physics teacher has reviewed exactly these versions", `Cannot be read from the site. Needed: their name, qualification, date and this digest in the teacher review record, for ${about}. An admin or head account approving in the site is not this.`);
  pending("marking-policy", "The marking rule for typed numbers is signed by that teacher", "Cannot be read from the site. The seven marking questions in the teacher review record are unanswered until they sign.");
  pending("written-tasks", "The scoring guide for the two written tasks is signed by that teacher", "Cannot be read from the site.");
  pending("consent", "Consent, guardian permission, removal and retention are decided by the owner", "Cannot be read from the site. Owner's decisions 2, 5, 6 and 15.");
  pending("protocol", "The protocol is approved, and two people who did not build the pilot have dry-run it", "Cannot be read from the site.");
  pending("browser", "Each participant's own browser profile reads Ready", "Checked in the browser, at /practice/rehearsal-check, before every visit.");
  return out;
}

/** Collects the facts again, so the gate reads the database as it is now. */
export async function runStudentGate(target: RehearsalTarget, qa: readonly CheckResult[]): Promise<GateRow[]> {
  const { collectFacts } = await import("./preflight");
  const { buildManifest } = await import("./manifest");
  return studentGate(await collectFacts(target), qa, await buildManifest(target));
}

const MARK = { met: "MET    ", blocked: "BLOCKED", pending: "PENDING" } as const;

/** Prints the gate and returns the exit code: 1 when something the site can see is not in place, otherwise 2. Never 0. */
export function printStudentGate(rows: readonly GateRow[]): 1 | 2 {
  const blocked = rows.filter((r) => r.status === "blocked").length;
  const waiting = rows.filter((r) => r.status === "pending").length;
  console.log("\nSTUDENT GATE. Separate from the internal QA check above, and stricter.\n");
  for (const r of rows) console.log(`${MARK[r.status]}  ${r.title}\n         ${r.detail}`);
  console.log(
    blocked
      ? `\nNOT FOR STUDENTS: ${blocked} blocked, and ${waiting} that only people can confirm.`
      : `\nNOT CLEARED BY THIS COMMAND: nothing the site can see is blocked, and ${waiting} things only people can confirm are still pending. This command never clears a student session. The owner's signature on the protocol does.`,
  );
  return blocked ? 1 : 2;
}
