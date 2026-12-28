"use client";

import PersonalArea from "@/components/personal/PersonalArea";
import { usePersonal } from "@/components/personal/usePersonal";
import { plural } from "@/lib/flashcards/browse";
import Link from "next/link";
import type { ReactNode } from "react";

/** "24 cards due for review", or nothing, above what it would push down. */
export default function DueCards({ children }: { children: ReactNode }) {
  // Not kept on the device: the number changes with every review.
  const { phase, data } = usePersonal<{ due: number }>("/api/flashcards/due");
  return (
    <PersonalArea phase={phase}>
      {data && data.due > 0 && (
        <p className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-5 text-slate-800">
          {plural(data.due, "card")} due for review{" "}
          <Link
            href="/flashcards/review"
            className="shrink-0 rounded-xl bg-sky-700 px-4 py-3 text-sm font-medium text-white hover:bg-sky-800"
          >
            Review now
          </Link>
        </p>
      )}
      {children}
    </PersonalArea>
  );
}
