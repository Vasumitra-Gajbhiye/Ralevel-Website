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
  guest: { answers: number; sets: number; read: number; saved: number };
  /** Stored entries of any kind, guest or account, apart from the profile code. */
  entries: number;
  /** Changes of a signed-in student still waiting to reach their account. */
  waiting: number;
  /** Days the test clock is ahead. */
  clockDays: number;
  /** Whether this page's own build would report, and whether a reporting client started. */
  reporting: { live: boolean; reason: string; started: boolean };
  server: Pick<ServerView, "database" | "rehearsal" | "analytics" | "redis">;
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

  add(
    "account",
    "Who is signed in",
    f.signedIn ? "warn" : "pass",
    f.signedIn
      ? `An account is signed in${f.waiting ? `, with ${plural(f.waiting, "change")} still to send` : ""}. A guest session should start signed out.`
      : "Nobody. Work stays in this browser.",
  );

  const { answers, sets, read, saved } = f.guest;
  const held = [answers && plural(answers, "answer"), sets && plural(sets, "practice set"), read && plural(read, "lesson marked read", "lessons marked read"), saved && plural(saved, "saved section")].filter(Boolean);
  add(
    "earlier-work",
    "No earlier work",
    f.entries ? "warn" : "pass",
    f.entries
      ? `This browser already holds ${held.length ? held.join(", ") : plural(f.entries, "stored entry", "stored entries")}. Right for a returning participant in their own profile. A new participant needs a profile with none.`
      : "Nothing from an earlier session is stored here.",
  );

  add(
    "profile",
    "Profile code",
    "warn",
    `${f.profile}. Write it on the session sheet. Two participants must never show the same code: that would mean they share a browser profile and would see each other's work.`,
  );
  return out;
}
