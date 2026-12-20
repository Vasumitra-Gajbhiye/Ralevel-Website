"use client";

import ListToolbar from "@/components/admin/ListToolbar";
import { ListPagination } from "@/components/ui/list-pagination";
import type { DeckView } from "@/lib/flashcards/service";
import type { AdminDeckRow } from "@/lib/flashcards/types";
import type { PaginationMeta } from "@/lib/pagination";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DeckStatusBadge, SourceLabel } from "./DeckBadges";
import ImportButton from "./import/ImportButton";
import NewDeckDialog from "./NewDeckDialog";

const VIEWS: { value: DeckView; label: string }[] = [
  { value: "all", label: "All" },
  { value: "review", label: "Needs review" },
  { value: "draft", label: "Drafts" },
  { value: "live", label: "Live" },
];

export default function DecksClient({
  rows,
  pagination,
  subjects,
  q,
  view,
  canPublish,
  canOpenDuet,
  duetIds,
}: {
  rows: AdminDeckRow[];
  pagination: PaginationMeta;
  subjects: { slug: string; name: string }[];
  q: string;
  view: DeckView;
  canPublish: boolean;
  canOpenDuet: boolean;
  /** Decks with cards that Duet wrote or edited. */
  duetIds: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-4xl space-y-5 tracking-normal">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Flashcards</h1>
        <p className="mt-1 text-sm text-slate-500">
          {canPublish
            ? "Publish decks, or review the ones staff send in."
            : "Make a deck, then send it for review. It goes live once it's approved."}
          {canOpenDuet && (
            <>
              {" "}
              <Link
                href="/admin/flashcards/duet"
                className="text-blue-600 underline-offset-2 hover:underline"
              >
                Duet
              </Link>
            </>
          )}
        </p>
      </div>

      <ListToolbar q={q} view={view} views={VIEWS}>
        <ImportButton subjects={subjects} />
        <NewDeckDialog subjects={subjects} />
      </ListToolbar>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            {q || view !== "all" ? "Nothing matches." : "No decks yet. Make the first one."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((deck) => (
              <li key={deck.id}>
                <Link
                  href={`/admin/flashcards/${deck.id}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                      <span className="truncate font-medium text-slate-900">{deck.title}</span>
                      <SourceLabel source={deck.source} duet={duetIds.includes(deck.id)} />
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {[
                        deck.subjectName,
                        deck.topic,
                        `${deck.cardCount} ${deck.cardCount === 1 ? "card" : "cards"}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <DeckStatusBadge status={deck.status} isLive={deck.isLive} />
                  <p
                    className="hidden w-32 shrink-0 truncate text-right text-xs text-slate-400 sm:block"
                    suppressHydrationWarning
                  >
                    {deck.updatedBy}
                    <br />
                    {formatDistanceToNow(new Date(deck.updatedAt), { addSuffix: true })}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ListPagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        onPageChange={(page) => {
          const params = new URLSearchParams();
          if (q) params.set("q", q);
          if (view !== "all") params.set("view", view);
          params.set("page", String(page));
          router.push(`${pathname}?${params}`);
        }}
      />
    </div>
  );
}
