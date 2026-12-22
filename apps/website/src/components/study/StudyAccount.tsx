"use client";

import { readTestClock } from "@/lib/study/clock";
import { applySnapshot } from "@/lib/study/device";
import { OUTBOX_EVENT, refuse, settle, waiting } from "@/lib/study/outbox";
import { browserTimeZone, type Owner } from "@/lib/study/owner";
import { setTrackWho } from "@/lib/course/track";
import { MAX_OPS, type Snapshot, type SyncOp } from "@/lib/study/sync-types";
import { useAuth } from "@clerk/nextjs";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import TestClock from "./TestClock";

type Study = {
  /** Whose study to read. Only meaningful once `ready`. */
  owner: Owner;
  /** False until it's known who is signed in. */
  ready: boolean;
  /** Whether the account's own copy has reached this device. Always true for a guest. */
  synced: boolean;
  /** Changes haven't reached the account, and the last try failed. */
  behind: boolean;
  /** Sends what is waiting, and brings back the account's copy when asked. */
  sync: (pull?: boolean) => Promise<boolean>;
};

/** Without the provider everyone is a guest, and nothing leaves the device. */
const StudyContext = createContext<Study>({ owner: null, ready: true, synced: true, behind: false, sync: async () => true });
export const useStudy = () => useContext(StudyContext);

const SEND_AFTER = 1500;
const RETRY_AFTER = 30_000;
/** Coming back to a page after this long checks for work from another device. */
const STALE_AFTER = 60_000;
/** If the sign-in service can't be reached, study carries on as a guest. */
const GIVE_UP_AFTER = 6000;

async function send(account: string, ops: readonly SyncOp[], pull: boolean, keepalive = false) {
  return fetch("/api/study/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account, ops, pull, timeZone: browserTimeZone() }),
    keepalive,
    ...(!keepalive && { signal: AbortSignal.timeout(15_000) }),
  });
}

/**
 * Knows whose study to show and keeps a signed-in student's devices in step.
 * Pages read and write the device's working copy. This sends the changes on.
 */
export default function StudyAccount({ children }: { children: ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const [gaveUp, setGaveUp] = useState(false);
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const [behind, setBehind] = useState(false);
  const [days, setDays] = useState(0);
  // Before any page effect asks for the time. The banner waits for hydration.
  useState(() => typeof document !== "undefined" && readTestClock());
  const ready = isLoaded || gaveUp;
  const owner: Owner = userId ?? null;
  const running = useRef<Promise<boolean>>(Promise.resolve(true));
  const pulledAt = useRef(0);

  useEffect(() => setDays(readTestClock()), []);
  // Events say whether anyone was signed in, and never who.
  useEffect(() => {
    if (ready) setTrackWho(owner ? "account" : "guest");
  }, [ready, owner]);
  useEffect(() => {
    if (isLoaded) return;
    const timer = window.setTimeout(() => setGaveUp(true), GIVE_UP_AFTER);
    return () => window.clearTimeout(timer);
  }, [isLoaded]);

  const sync = useCallback(
    (pull = false) => {
      if (!owner) return Promise.resolve(true);
      const run = async () => {
        try {
          let wanted = pull;
          for (;;) {
            const ops = waiting(owner).slice(0, MAX_OPS);
            if (!ops.length && !wanted) break;
            const res = await send(owner, ops, wanted);
            if (res.status === 400 && ops.length) {
              // One change the server can't read must not hold up the rest.
              for (const op of ops) {
                const one = await send(owner, [op], false);
                if (one.ok) settle(owner, [op]);
                else if (one.status === 400) refuse(owner, op);
                else throw new Error(String(one.status));
              }
              continue;
            }
            if (!res.ok) throw new Error(String(res.status));
            settle(owner, ops);
            const { snapshot } = (await res.json()) as { snapshot?: Snapshot };
            if (snapshot) {
              applySnapshot(owner, snapshot);
              pulledAt.current = Date.now();
              setSyncedFor(owner);
              wanted = false;
            }
          }
          setBehind(false);
          return true;
        } catch {
          setBehind(waiting(owner).length > 0);
          // Show what the device has rather than wait for ever.
          setSyncedFor(owner);
          return false;
        }
      };
      running.current = running.current.then(run, run);
      return running.current;
    },
    [owner],
  );

  useEffect(() => {
    if (!ready || !owner) return;
    let timer: number | undefined;
    const later = (after: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        if (!(await sync())) later(RETRY_AFTER);
      }, after);
    };
    const onChange = () => later(SEND_AFTER);
    const onOnline = () => void sync(true);
    const onVisible = () => {
      if (document.visibilityState === "hidden") {
        const ops = waiting(owner).slice(0, MAX_OPS);
        // Not taken off the queue, in case the page is closing. Sending twice is safe.
        if (ops.length) void send(owner, ops, false, true).catch(() => {});
      } else if (Date.now() - pulledAt.current > STALE_AFTER) void sync(true);
    };
    void sync(true);
    window.addEventListener(OUTBOX_EVENT, onChange);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(OUTBOX_EVENT, onChange);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ready, owner, sync]);

  const value = useMemo(
    () => ({ owner, ready, synced: ready && (!owner || syncedFor === owner), behind, sync }),
    [owner, ready, syncedFor, behind, sync],
  );
  return (
    <StudyContext value={value}>
      {children}
      {days > 0 && <TestClock days={days} />}
    </StudyContext>
  );
}
