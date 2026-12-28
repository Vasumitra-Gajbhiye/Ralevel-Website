"use client";

import { Busy } from "@/components/ui/spinner";
import { enqueue, wasRefused } from "@/lib/study/outbox";
import { forgetGuestWork, guestWork, type GuestWork, leaveWork, wasLeft } from "@/lib/study/guest-work";
import { useEffect, useState } from "react";
import { useStudy } from "./StudyAccount";

const names = new Intl.ListFormat("en-GB", { type: "conjunction" });
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

const describe = ({ answers, read, pages, saved }: GuestWork) =>
  names.format(
    [
      answers && plural(answers, "practice answer"),
      read && `${plural(read, "lesson")} done`,
      pages && `${plural(pages, "page")} ticked off`,
      saved && plural(saved, "saved section"),
    ].filter((part): part is string => !!part),
  );

/**
 * After signing in, offers to add what was done on this device before. Nothing
 * moves by itself, because it may be someone else's.
 */
export default function KeepGuestWork({ className = "" }: { className?: string }) {
  const { owner, ready, sync } = useStudy();
  const [work, setWork] = useState<GuestWork | null>(null);
  const [state, setState] = useState<"ask" | "adding" | "added" | "partly" | "failed" | "left">("ask");
  useEffect(() => {
    if (!ready || !owner) return;
    const found = guestWork();
    setWork(found && !wasLeft(owner, found) ? found : null);
    setState("ask");
  }, [owner, ready]);
  if (!owner || !work) return null;

  async function add() {
    if (state === "adding") return;
    setState("adding");
    enqueue(owner, ...work!.ops);
    if (!(await sync(true))) setState("failed");
    else if (work!.ops.some((op) => wasRefused(owner!, op))) {
      // The only copy of what didn't go is here, so it stays.
      leaveWork(owner!, work!);
      setState("partly");
    } else {
      forgetGuestWork();
      setState("added");
    }
  }

  return (
    <section
      aria-label="Work from before you signed in"
      className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-sky-200 bg-sky-50/60 px-5 py-4 ${className}`}
    >
      <p role="status" className="min-w-0 flex-1 basis-72 text-sm leading-relaxed text-slate-700">
        {state === "added" ? (
          "Added to your account."
        ) : state === "left" ? (
          // Said once, so it isn't taken for lost.
          "Left where it is. It’s still in this browser, and you’ll see it when you’re signed out."
        ) : state === "partly" ? (
          "Some of this couldn’t be added to your account. It’s still in this browser, and you’ll see it when you’re signed out."
        ) : state === "failed" ? (
          "Couldn’t reach your account. Everything is still in this browser, and we’ll keep trying."
        ) : (
          <>
            <span className="font-semibold text-slate-900">Is this yours?</span> Before you signed in, this browser had{" "}
            {describe(work)}. It stays here, and out of your account, unless you add it.
          </>
        )}
      </p>
      {state === "added" || state === "partly" || state === "left" ? null : (
        <div className="flex flex-wrap items-center gap-x-5">
          <button
            type="button"
            aria-disabled={state === "adding"}
            onClick={() => void add()}
            className="min-h-11 rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 aria-disabled:opacity-60"
          >
            {state === "adding" ? <Busy>Adding…</Busy> : state === "failed" ? "Try again" : "Add to my account"}
          </button>
          {state === "ask" && (
            <button
              type="button"
              onClick={() => {
                leaveWork(owner, work);
                setState("left");
              }}
              className="min-h-11 text-sm font-medium text-sky-700 hover:underline"
            >
              Leave it
            </button>
          )}
        </div>
      )}
    </section>
  );
}
