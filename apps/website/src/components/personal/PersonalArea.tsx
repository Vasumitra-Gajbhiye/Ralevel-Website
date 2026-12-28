"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { Personal } from "./usePersonal";

/** Runs as the page is read, before anything here is painted. The page is the same for everyone, so only the browser can tell. */
const HOLD =
  'if(/(^|; )__client_uat[^=;]*=[1-9]/.test(document.cookie))document.currentScript.parentElement.dataset.personal="wait"';

const never = () => () => {};

/**
 * The part of a shared page that a student's own data can move. While that data is on its way a signed-in
 * student sees the outline of each row (globals.css), so nothing jumps when it arrives. A guest sees the page at once.
 */
export default function PersonalArea({ phase, children }: { phase: Personal<unknown>["phase"]; children: ReactNode }) {
  // Only in the page the server sent. A script added later by React would not run.
  const sent = useSyncExternalStore(never, () => false, () => true);
  return (
    <div data-personal={phase} aria-busy={phase === "wait"} suppressHydrationWarning>
      {sent && <script dangerouslySetInnerHTML={{ __html: HOLD }} />}
      {children}
    </div>
  );
}
