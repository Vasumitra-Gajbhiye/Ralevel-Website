// What must be true of one participant's browser before a rehearsal session.
// The preflight command can't see a browser, so /practice/rehearsal-check
// collects these facts in the page and this judges them. Pure and client-safe.

import type { CheckResult } from "./checks";
import type { ServerView } from "./view-types";

export type BrowserFacts = {
  /** Whether the browser keeps what the site stores, checked by writing and reading back. */
  storage: boolean;
  /** Known only once the sign-in service has answered or been given up on. */
  signedIn: boolean;
  /** Study the site has stored in this browser, by whose it is. */
  guest: { answers: number; sets: number; read: number; pages: number; saved: number };
  /** Stored entries of any kind, guest or account, apart from the profile code. */
  entries: number;
  /** Changes of a signed-in student still waiting to reach their account. */
  waiting: number;
  /** Days the test clock is ahead. */
  clockDays: number;
  /** Whether this page's own build would report, and whether a reporting client started. */
  reporting: { live: boolean; reason: string; started: boolean };
  server: Pick<ServerView, "database" | "rehearsal" | "analytics" | "redis" | "reports" | "accountsClosed">;
  /** Receipts this browser holds: reports it sent, or tried to send, and can still withdraw. */
  receipts: number;
  /** How many of those never had an answer from the site. They may or may not be in the database. */
  unsent: number;
  /** False when the receipts could not all be read, so there may be reports this browser cannot name. */
  receiptsReadable: boolean;
  /** Answers kept here that were marked against a version no longer given to new sets. */
  older: { answers: number; questions: string[] };
  /** Made up at random in this browser and never sent anywhere. */
  profile: string;
};

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A short code from random bytes. Not derived from the person, the device or the time. */
export function profileCode(bytes: Uint8Array): string {
  const text = [...bytes.slice(0, 8)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${text.slice(0, 4)}-${text.slice(4)}`;
}

export const isProfileCode = (value: unknown): value is string => typeof value === "string" && /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(value);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function browserChecks(f: BrowserFacts): CheckResult[] {
  const out: CheckResult[] = [];
  const add = (id: string, title: string, status: CheckResult["status"], detail: string) => out.push({ id, title, status, detail });

  add(
    "storage",
    "This browser keeps work",
    f.storage ? "pass" : "fail",
    f.storage
      ? "Answers and reading places will still be here after a reload."
      : "This browser won't store anything, so answers vanish when the tab closes. Leave private browsing, or allow site data for this address.",
  );

  const reports = f.reporting.live || f.reporting.started || f.server.analytics.live;
  add(
    "reporting",
    "Nothing is reported",
    reports ? "fail" : "pass",
    reports
      ? "Reporting is on in this build. Stop: a rehearsal must send nothing. Start the site with pnpm pilot:dev."
      : `Reporting is off in the page (${f.reporting.reason}) and on the server (${f.server.analytics.reason}).`,
  );

  add(
    "database",
    "Disposable database",
    f.server.rehearsal && !f.server.redis ? "pass" : "fail",
    f.server.rehearsal && !f.server.redis
      ? `${f.server.database}. Nothing is shared with any other database.`
      : f.server.rehearsal
        ? "The shared cache is on. Start the site with pnpm pilot:dev, which turns it off."
        : `This site is using ${f.server.database}, which is not a rehearsal database. Start it with pnpm pilot:dev.`,
  );

  add(
    "clock",
    "The clock is today",
    f.clockDays ? "warn" : "pass",
    f.clockDays
      ? `The test clock is ${plural(f.clockDays, "day")} ahead. Right for a next-day session. For a first session, choose Back to today on the test clock bar.`
      : "The test clock is not moved.",
  );

  const closed = f.server.accountsClosed;
  add(
    "account",
    "Who is signed in",
    f.signedIn ? (closed ? "fail" : "warn") : closed ? "pass" : "warn",
    f.signedIn
      ? closed
        ? `An account is signed in, in a session that is for guests only${f.waiting ? `, with ${plural(f.waiting, "change")} still to send` : ""}. Stop: sign out, or use a browser profile that never signed in.`
        : `An account is signed in${f.waiting ? `, with ${plural(f.waiting, "change")} still to send` : ""}. A guest session should start signed out.`
      : closed
        ? "Nobody, and the sign-in pages are closed for this session. Work stays in this browser."
        : "Nobody, but sign-in is open: the site was started with --accounts. Right for staff trying an account. For a participant, start it without --accounts.",
  );

  const mode = f.server.reports;
  const these = f.receipts === 1 ? "it" : "them";
  add(
    "reports",
    "“Report an issue”",
    !f.receiptsReadable ? "fail" : f.receipts || mode !== "off" ? "warn" : "pass",
    !f.receiptsReadable
      ? "This browser’s record of the reports it sent can’t be read, so it can’t say which reports are its own or withdraw them. Stop: don’t remove anything here. The person running the session removes them with pnpm pilot:reports, as the rehearsal guide says."
      : f.receipts
        ? `This browser holds ${plural(f.receipts, "receipt")} for ${f.receipts === 1 ? "a report" : "reports"} it sent${f.unsent ? ` (${f.unsent} never had an answer from the site, so ${f.unsent === 1 ? "it" : "they"} may or may not have been stored)` : ""}. The rehearsal database keeps ${these}, with any words typed, until withdrawn. “Remove this browser’s study data” withdraws ${these} first.`
        : mode === "off"
          ? "Stores nothing in this session. A participant who spots a problem tells the person running it."
          : mode === "receipts"
            ? "Switched on (--reports). A report can hold words the participant typed, kept in the rehearsal database until it is withdrawn here. Use this only if that was agreed."
            : "Stores reports with no receipt kept here, so they can’t be withdrawn later. Start the site with pnpm pilot:dev.",
  );

  const { answers, sets, read, pages, saved } = f.guest;
  const held = [answers && plural(answers, "answer"), sets && plural(sets, "practice set"), read && plural(read, "lesson done", "lessons done"), pages && plural(pages, "page ticked off", "pages ticked off"), saved && plural(saved, "saved section")].filter(Boolean);
  add(
    "earlier-work",
    "No earlier work",
    f.entries ? "warn" : "pass",
    f.entries
      ? `This browser already holds ${held.length ? held.join(", ") : plural(f.entries, "stored entry", "stored entries")}. Right for a returning participant in their own profile. A new participant needs a profile with none.`
      : "Nothing from an earlier session is stored here.",
  );

  add(
    "older-versions",
    "Answers are on the versions served now",
    f.older.answers ? "warn" : "pass",
    f.older.answers
      ? `${plural(f.older.answers, "answer")} kept in this browser ${f.older.answers === 1 ? "was" : "were"} marked against a version that has since been replaced or withdrawn: ${f.older.questions.join(", ")}. ${f.older.answers === 1 ? "It keeps" : "They keep"} that marking. Don’t count ${f.older.answers === 1 ? "it" : "them"} with new answers. A participant whose results matter starts in a profile with none.`
      : "No answer kept here was marked against a replaced version.",
  );

  add(
    "profile",
    "Profile code",
    "warn",
    `${f.profile}. Write it on the session sheet. Two participants must never show the same code: that would mean they share a browser profile and would see each other's work.`,
  );
  return out;
}

/* --------------------------- Replaced versions --------------------------- */

type AnsweredSet = { items: readonly { ref: { id: string; revision: number }; attempt?: unknown }[] };

/**
 * Answers in these sets whose question has since moved on: a newer version is
 * served, or the question was withdrawn. A set keeps the version it began
 * with, so such answers were marked by the older rule and stay that way.
 */
export function olderAnswers(sets: readonly AnsweredSet[], current: readonly { id: string; revision: number }[]): { answers: number; questions: string[] } {
  const now = new Map(current.map((q) => [q.id, q.revision]));
  const old = sets.flatMap((set) => set.items).filter((item) => item.attempt && now.get(item.ref.id) !== item.ref.revision);
  return { answers: old.length, questions: [...new Set(old.map((item) => `${item.ref.id} r${item.ref.revision}`))].sort() };
}

/* ------------------------------- Removal --------------------------------- */

export type Withdrawal = { gone: string[]; failed: string[] };

/** As many as one request may name. */
const BATCH = 50;

/**
 * Asks the site to delete these reports, a batch at a time. A report counts
 * as gone only when `send` returns its ID, which the site does after reading
 * its database back and finding nothing: a dropped connection, an error, a
 * vague answer or an ID the site did not name is a failure, never a guess.
 */
export async function withdrawReports(ids: readonly string[], send: (ids: string[]) => Promise<readonly string[]>): Promise<Withdrawal> {
  const out: Withdrawal = { gone: [], failed: [] };
  const all = [...new Set(ids.map((id) => id.toLowerCase()))];
  for (let i = 0; i < all.length; i += BATCH) {
    const batch = all.slice(i, i + BATCH);
    let gone = new Set<string>();
    try {
      const answer = await send(batch);
      gone = new Set(Array.isArray(answer) ? answer.filter((id): id is string => typeof id === "string").map((id) => id.toLowerCase()) : []);
    } catch {
      gone = new Set();
    }
    for (const id of batch) (gone.has(id) ? out.gone : out.failed).push(id);
  }
  return out;
}

/** The one request that withdraws reports. Returns only the IDs the site itself says are gone. */
export async function sendWithdrawals(ids: string[], request: typeof fetch = fetch): Promise<string[]> {
  const res = await request("/api/learn/reports", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
  if (!res.ok) return [];
  const body = (await res.json().catch(() => null)) as { gone?: unknown } | null;
  return Array.isArray(body?.gone) ? body.gone.filter((id): id is string => typeof id === "string") : [];
}

/**
 * What "Remove this browser's study data" did. "kept" and "unreadable" mean
 * nothing but confirmed receipts was touched.
 */
export type Removal =
  | { kind: "removed"; withdrawn: number }
  | { kind: "kept"; withdrawn: number; left: string[] }
  | { kind: "unreadable" };

export type RemovalSteps = {
  /** The receipts this browser holds now, and whether they could all be read. */
  receipts: () => { readable: boolean; list: readonly { id: string }[] };
  /** Removes one receipt, and says whether it is really gone from the browser. */
  drop: (id: string) => boolean;
  send: (ids: string[]) => Promise<readonly string[]>;
  /** Removes everything else the site stored here. Never a receipt. */
  clear: () => void;
};

/**
 * Reports first, because they are the one thing held outside this browser.
 * If any can't be withdrawn, or the receipts can't be read, nothing else is
 * removed: the receipts are the only way to find those reports again. Another
 * tab may send a report while this runs, so the receipts are read again after
 * clearing, and it only says "removed" once none is left.
 */
export async function removeStudyData(steps: RemovalSteps): Promise<Removal> {
  let withdrawn = 0;
  for (let pass = 0; pass < 4; pass++) {
    const held = steps.receipts();
    if (!held.readable) return { kind: "unreadable" };
    if (!held.list.length) {
      steps.clear();
      const after = steps.receipts();
      if (!after.readable) return { kind: "unreadable" };
      if (!after.list.length) return { kind: "removed", withdrawn };
      continue;
    }
    const { gone, failed } = await withdrawReports(held.list.map((r) => r.id), steps.send);
    const stuck = gone.filter((id) => !steps.drop(id));
    withdrawn += gone.length - stuck.length;
    if (failed.length || stuck.length) return { kind: "kept", withdrawn, left: [...failed, ...stuck] };
  }
  return { kind: "kept", withdrawn, left: steps.receipts().list.map((r) => r.id) };
}
