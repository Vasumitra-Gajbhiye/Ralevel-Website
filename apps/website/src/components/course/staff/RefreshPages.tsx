"use client";

import { Busy } from "@/components/ui/spinner";
import { useState } from "react";
import { postStaff } from "./post";
import { quiet } from "./ui";

/**
 * For older notes changed outside these pages. The site remembers course pages
 * for up to an hour, and a script that publishes or removes older notes can't
 * tell it to forget. This can. It changes no record.
 */
export default function RefreshPages({ course }: { course: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | { error: string }>("idle");

  async function refresh() {
    setState("busy");
    const reply = await postStaff<{ refreshed: string[] }>("refresh", { course });
    setState(reply.ok ? "done" : { error: reply.error });
  }

  return (
    <div className="mt-10 border-t border-slate-200 pt-4 text-sm text-slate-600">
      <p>
        Older notes published or removed outside these pages can take up to an hour to show on the course, in search and at a lesson’s
        address. Lessons and questions reviewed here show within about five minutes.
      </p>
      <button type="button" onClick={refresh} disabled={state === "busy"} className={quiet}>
        {state === "busy" ? <Busy>Refreshing…</Busy> : "Refresh student pages now"}
      </button>
      <p role="status" className="min-h-5">
        {state === "done" && "Refreshed. The next visit to each page reads the latest records."}
        {typeof state === "object" && <span className="text-red-700">{state.error}</span>}
      </p>
    </div>
  );
}
