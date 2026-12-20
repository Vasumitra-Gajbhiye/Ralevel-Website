"use client";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { DeckEvent } from "@/lib/flashcards/types";
import { format } from "date-fns";

const LABELS: Record<DeckEvent["type"], string> = {
  created: "created the deck",
  cards_added: "added cards",
  cards_edited: "edited cards",
  cards_removed: "removed cards",
  submitted: "sent it for review",
  withdrawn: "withdrew it",
  changes_requested: "requested changes",
  published: "published it",
  unpublished: "took it down",
  discarded: "discarded unpublished changes",
};

export default function DeckHistory({
  open,
  onOpenChange,
  events,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  events: DeckEvent[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto tracking-normal">
        <SheetHeader>
          <SheetTitle>History</SheetTitle>
        </SheetHeader>
        <ol className="mt-6 space-y-5 text-sm">
          {[...events].reverse().map((event) => (
            <li key={`${event.at}-${event.type}`}>
              <p className="text-slate-700">
                <span className="font-medium text-slate-900">{event.by.name}</span>{" "}
                {LABELS[event.type]}
                {event.via === "mcp" && " through AI"}
              </p>
              {event.note && <p className="mt-1 whitespace-pre-wrap text-slate-600">{event.note}</p>}
              <p className="mt-0.5 text-xs text-slate-400">
                {format(new Date(event.at), "d MMM yyyy, HH:mm")}
              </p>
            </li>
          ))}
        </ol>
      </SheetContent>
    </Sheet>
  );
}
