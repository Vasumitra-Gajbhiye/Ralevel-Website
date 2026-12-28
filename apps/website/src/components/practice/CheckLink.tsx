"use client";

import { PiArrowDownBold } from "react-icons/pi";
import type { ReactNode } from "react";

/**
 * Sends a student from an activity to the check that follows it. One press
 * opens that check and puts the keyboard there. Without scripts it is a plain
 * link to the check, which opens by hand.
 */
export default function CheckLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a
      href={`#${to}`}
      onClick={(event) => {
        const check = document.getElementById(to);
        if (!check) return;
        event.preventDefault();
        if (check instanceof HTMLDetailsElement) check.open = true;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        check.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
        // The first thing to act on inside it, or its heading while the question is still loading.
        const target = check.querySelector<HTMLElement>("input, button") ?? document.getElementById(`${to}-heading`);
        target?.focus({ preventScroll: true });
      }}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800"
    >
      {children}
      <PiArrowDownBold aria-hidden size={16} />
    </a>
  );
}
