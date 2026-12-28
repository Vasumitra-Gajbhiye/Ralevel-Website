"use client";

import { Busy } from "@/components/ui/spinner";
import { useStudy } from "@/components/study/StudyAccount";
import { analyticsPolicy } from "@/lib/analytics/policy";
import { readJournal } from "@/lib/course/track";
import { loadSessions } from "@/lib/course/practice/session";
import { dropReceipt, isReceiptKey, loadReceipts } from "@/lib/course/report-policy";
import { browserChecks, isProfileCode, profileCode, olderAnswers, removeStudyData, sendWithdrawals, type Removal, type BrowserFacts } from "@/lib/physics9702/rehearsal/browser";
import type { ServerView } from "@/lib/physics9702/rehearsal/view-types";
import { readTestClock } from "@/lib/study/clock";
import { guestWork } from "@/lib/study/guest-work";
import { waiting } from "@/lib/study/outbox";
import posthog from "posthog-js";
import { useCallback, useEffect, useState } from "react";
import { primary, secondary } from "./Question";

const PROFILE_KEY = "ralevel.rehearsalProfile";
const PREFIX = "ralevel.";
const MARK = { pass: "Ready", fail: "Stop", warn: "Check" } as const;
const TONE = { pass: "text-emerald-700", fail: "text-red-700", warn: "text-amber-700" } as const;

function storageWorks() {
  try {
    const key = `${PREFIX}rehearsalProbe`;
    localStorage.setItem(key, "1");
    const kept = localStorage.getItem(key) === "1";
    localStorage.removeItem(key);
    return kept;
  } catch {
    return false;
  }
}

/** This browser profile's code, made once and kept only here. */
function profile(): string {
  try {
    const kept = localStorage.getItem(PROFILE_KEY);
    if (isProfileCode(kept)) return kept;
    const made = profileCode(crypto.getRandomValues(new Uint8Array(8)));
    localStorage.setItem(PROFILE_KEY, made);
    return made;
  } catch {
    return "none";
  }
}

function storedKeys(): string[] {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(PREFIX) && key !== PROFILE_KEY);
  } catch {
    return [];
  }
}

function collect(server: BrowserFacts["server"], current: ServerView["current"], owner: string | null): BrowserFacts {
  const work = guestWork();
  const policy = analyticsPolicy();
  return {
    storage: storageWorks(),
    signedIn: !!owner,
    guest: { answers: work?.answers ?? 0, sets: loadSessions(null).length, read: work?.read ?? 0, pages: work?.pages ?? 0, saved: work?.saved ?? 0 },
    entries: storedKeys().length,
    waiting: owner ? waiting(owner).length : 0,
    clockDays: readTestClock(),
    reporting: { live: policy.live, reason: policy.reason, started: !!(posthog as { __loaded?: boolean }).__loaded },
    server,
    receipts: loadReceipts().list.length,
    unsent: loadReceipts().list.filter((r) => !r.sent).length,
    receiptsReadable: loadReceipts().readable,
    older: olderAnswers(loadSessions(null), current),
    profile: profile(),
  };
}

/** The checks only a participant's own browser can answer, and a way to empty it afterwards. */
/** What the last removal did. "local" is the choice to empty this browser and leave its reports in the database. */
type Outcome = Removal | { kind: "local"; left: string[] };

export default function RehearsalCheck({ server, current }: { server: BrowserFacts["server"]; current: ServerView["current"] }) {
  const { owner, ready } = useStudy();
  const [facts, setFacts] = useState<BrowserFacts | null>(null);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const look = useCallback(() => setFacts(collect(server, current, owner)), [server, current, owner]);
  useEffect(() => {
    if (ready) look();
  }, [ready, look]);

  if (!facts) return <p className="mt-6 text-slate-600"><Busy>Checking this browser…</Busy></p>;
  const results = browserChecks(facts);
  const stop = results.some((r) => r.status === "fail");
  // The profile code is always there to write down. Anything else to check changes the heading.
  const toCheck = results.filter((r) => r.status === "warn" && r.id !== "profile").length;

  // What this browser recorded of the session: which pages and buttons, and whether answers were right.
  // Never an answer, a name or an address that says who. It leaves this browser only by this button.
  const download = () => {
    const record = { profile: facts.profile, exported: new Date().toISOString(), events: readJournal() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 1)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `rehearsal-record-${facts.profile}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const events = readJournal().length;

  /** Everything but the receipts, which go one at a time and only as the site confirms each report is gone. */
  const clearBrowser = () => {
    for (const key of storedKeys()) if (!isReceiptKey(key)) localStorage.removeItem(key);
  };

  const empty = async () => {
    if (removing) return;
    setRemoving(true);
    setOutcome(await removeStudyData({ receipts: loadReceipts, drop: dropReceipt, send: sendWithdrawals, clear: clearBrowser }));
    setAsking(false);
    setRemoving(false);
    look();
  };

  /** Chosen on purpose after a failed withdrawal: this browser is emptied and the reports stay in the database. */
  const emptyBrowserOnly = () => {
    const left = loadReceipts().list.map((r) => r.id);
    for (const key of storedKeys()) localStorage.removeItem(key);
    setOutcome({ kind: "local", left });
    look();
  };
  const reports = (n: number) => `${n} ${n === 1 ? "report" : "reports"}`;

  return (
    <>
      <p role="status" className="mt-6 text-lg font-semibold tracking-tight text-slate-900">
        {stop ? "Don’t start yet" : toCheck ? "Ready, if what’s marked Check is expected" : "This browser is ready"}
      </p>
      <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
        {results.map((r) => (
          <li key={r.id} data-check={r.id} data-status={r.status} className="py-3">
            <p className="flex items-baseline justify-between gap-4">
              <span className="font-medium text-slate-900">{r.title}</span>
              <span className={`shrink-0 text-sm font-semibold ${r.id === "profile" ? "text-slate-600" : TONE[r.status]}`}>
                {r.id === "profile" ? "Write down" : MARK[r.status]}
              </span>
            </p>
            <p className="mt-1 text-sm text-slate-600">{r.detail}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={look} className={primary}>
          Check again
        </button>
        {facts.entries > 0 && !asking && (
          <button
            type="button"
            onClick={() => {
              setOutcome(null);
              setAsking(true);
            }}
            className={secondary}
          >
            Remove this browser’s study data
          </button>
        )}
        {events > 0 && (
          <button type="button" onClick={download} className={secondary}>
            Download the session record
          </button>
        )}
      </div>
      {events > 0 && (
        <p data-check="record" className="mt-3 text-sm text-slate-600">
          This browser has recorded {events} {events === 1 ? "event" : "events"} of the session: pages opened, sets started, and whether each answer
          was right. No answer, name or email is in it. It is kept only here, and sent nowhere. Download it only if the participant agreed to that.
        </p>
      )}
      {asking && (
        <div role="alertdialog" aria-labelledby="empty-title" className="mt-4 rounded-xl border border-slate-200 p-4">
          <p id="empty-title" className="font-medium text-slate-900">
            Remove everything the site has stored in this browser?
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Answers, practice sets, reading places, saved sections and the session record kept here are deleted and can’t be brought back.
            {facts.receipts > 0 && ` First, the ${reports(facts.receipts)} this browser holds a receipt for ${facts.receipts === 1 ? "is" : "are"} withdrawn from the rehearsal database.`} The
            profile code stays. Anything saved to an account, a session record already downloaded and anything on paper are not touched.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => void empty()} aria-disabled={removing} className={`${primary} aria-disabled:opacity-60`}>
              {removing ? <Busy>Removing…</Busy> : "Remove it"}
            </button>
            <button type="button" onClick={() => setAsking(false)} className={secondary}>
              Keep it
            </button>
          </div>
        </div>
      )}
      {outcome && (
        <div role="status" data-check="removal" data-outcome={outcome.kind} className="mt-4 rounded-xl border border-slate-200 p-4 text-sm text-slate-700">
          {outcome.kind === "removed" && (
            <>
              <p className="font-medium text-slate-900">Removed.</p>
              <p className="mt-1">
                Everything the site stored in this browser is gone.
                {outcome.withdrawn > 0 && ` The site confirmed that the ${reports(outcome.withdrawn)} this browser held a receipt for ${outcome.withdrawn === 1 ? "is" : "are"} not in the rehearsal database.`}
              </p>
              <p className="mt-1 text-slate-600">Not removed by this button: anything saved to an account, a session record already downloaded, and notes on paper.</p>
            </>
          )}
          {outcome.kind === "kept" && (
            <>
              <p className="font-medium text-red-700">Nothing in this browser was removed.</p>
              <p className="mt-1">
                {reports(outcome.left.length)} couldn’t be withdrawn from the rehearsal database
                {outcome.withdrawn > 0 && `, and ${outcome.withdrawn} ${outcome.withdrawn === 1 ? "was" : "were"}`}. This browser’s data is kept, because it is the only
                record of which reports they are. Check that the site is running, then try again.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" onClick={() => void empty()} aria-disabled={removing} className={`${primary} aria-disabled:opacity-60`}>
                  {removing ? <Busy>Trying…</Busy> : "Try again"}
                </button>
                <button type="button" onClick={emptyBrowserOnly} className={secondary}>
                  Empty this browser only
                </button>
              </div>
            </>
          )}
          {outcome.kind === "unreadable" && (
            <>
              <p className="font-medium text-red-700">Nothing in this browser was removed.</p>
              <p className="mt-1">
                This browser’s record of the reports it sent can’t be read, so it can’t ask for them to be deleted. Everything is kept as it is. The
                person running the session removes the reports from the rehearsal database with pnpm pilot:reports, then empties this browser profile.
              </p>
            </>
          )}
          {outcome.kind === "local" && (
            <>
              <p className="font-medium text-slate-900">This browser was emptied. {reports(outcome.left.length)} still in the rehearsal database.</p>
              <p className="mt-1">
                Write these down now. They are the only way to pick out these reports, and this page won’t show them again. The person running the
                session deletes each with pnpm pilot:reports --remove:
              </p>
              <ul className="mt-1 font-mono text-xs">
                {outcome.left.map((id) => (
                  <li key={id}>{id}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  );
}
