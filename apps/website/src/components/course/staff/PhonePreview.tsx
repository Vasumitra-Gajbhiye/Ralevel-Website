"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { quiet } from "./ui";

/** The student's page at the width of a phone. */
export default function PhonePreview({ full, quick, title }: { full: string; quick?: string; title: string }) {
  const [view, setView] = useState<"full" | "quick">("full");
  const src = view === "quick" && quick ? quick : full;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">What a student sees</h2>
        <a href={src} target="_blank" rel="noreferrer" className={quiet}>
          Open
          <span className="sr-only"> in a new tab</span>
          <ExternalLink aria-hidden size={14} />
        </a>
      </div>
      {quick && (
        <div className="mb-3 mt-1 hidden gap-1 rounded-xl bg-slate-100 p-1 text-sm font-medium xl:flex">
          {(["full", "quick"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`min-h-9 flex-1 rounded-lg ${view === v ? "bg-white text-sky-800 shadow-sm" : "text-slate-600"}`}
            >
              {v === "full" ? "Full notes" : "Quick revision"}
            </button>
          ))}
        </div>
      )}
      <div className="hidden overflow-hidden rounded-[28px] border-[6px] border-slate-200 bg-white xl:block">
        <iframe key={src} src={src} title={`${title}, as a student sees it on a phone`} className="block h-[600px] w-[375px]" />
      </div>
    </div>
  );
}
