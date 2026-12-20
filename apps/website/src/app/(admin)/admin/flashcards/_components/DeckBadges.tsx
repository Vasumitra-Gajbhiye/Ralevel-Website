import { DECK_STATUS_LABELS } from "@/lib/flashcards/rules";
import type { DeckStatus } from "@/lib/flashcards/types";
import { cn } from "@/lib/utils";
import type { DeckSource } from "@/lib/validation/flashcards";

const STYLES: Record<DeckStatus, string> = {
  draft: "bg-slate-100 text-slate-600 ring-slate-200",
  in_review: "bg-amber-50 text-amber-800 ring-amber-200",
  changes_requested: "bg-orange-50 text-orange-800 ring-orange-200",
  published: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

/** Says when a deck with unpublished edits is still live in its old form. */
export function DeckStatusBadge({ status, isLive }: { status: DeckStatus; isLive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        STYLES[status],
      )}
    >
      {isLive && status !== "published" && "Live · "}
      {isLive && status === "draft" ? "unpublished edits" : DECK_STATUS_LABELS[status]}
    </span>
  );
}

const SOURCE_LABELS: Record<DeckSource, string | null> = {
  manual: null,
  import: "Imported",
  ai: "AI",
};

/** Tells reviewers which decks to check more closely. */
export function SourceLabel({ source, duet = false }: { source: DeckSource; duet?: boolean }) {
  const label = duet ? "Duet" : SOURCE_LABELS[source];
  return label ? (
    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-700">
      {label}
    </span>
  ) : null;
}
