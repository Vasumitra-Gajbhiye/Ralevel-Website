"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { analyticsPolicy } from "@/lib/analytics/policy";
import { readJournal } from "@/lib/course/track";
import { loadSessions } from "@/lib/course/practice/session";
import { browserChecks, isProfileCode, profileCode, type BrowserFacts } from "@/lib/physics9702/rehearsal/browser";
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

function collect(server: BrowserFacts["server"], owner: string | null): BrowserFacts {
  const work = guestWork();
  const policy = analyticsPolicy();
  return {
    storage: storageWorks(),
    signedIn: !!owner,
    guest: { answers: work?.answers ?? 0, sets: loadSessions(null).length, read: work?.read ?? 0, saved: work?.saved ?? 0 },
    entries: storedKeys().length,
    waiting: owner ? waiting(owner).length : 0,
    clockDays: readTestClock(),
    reporting: { live: policy.live, reason: policy.reason, started: !!(posthog as { __loaded?: boolean }).__loaded },
    server,
    profile: profile(),
  };
}

/** The checks only a participant's own browser can answer, and a way to empty it afterwards. */
export default function RehearsalCheck({ server }: { server: Pick<ServerView, "database" | "rehearsal" | "analytics" | "redis"> }) {
  const { owner, ready } = useStudy();
  const [facts, setFacts] = useState<BrowserFacts | null>(null);
  const [asking, setAsking] = useState(false);
  const look = useCallback(() => setFacts(collect(server, owner)), [server, owner]);
  useEffect(() => {
    if (ready) look();
  }, [ready, look]);

  if (!facts) return <p className="mt-6 text-slate-600">Checking this browser…</p>;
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

  const empty = () => {
    for (const key of storedKeys()) localStorage.removeItem(key);
    setAsking(false);
    look();
  };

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
          <button type="button" onClick={() => setAsking(true)} className={secondary}>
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
            Answers, practice sets, reading places, saved sections and the session record kept here are deleted and can’t be brought back. The
            profile code stays. Anything
            saved to an account in the rehearsal database is not touched.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={empty} className={primary}>
              Remove it
            </button>
            <button type="button" onClick={() => setAsking(false)} className={secondary}>
              Keep it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
