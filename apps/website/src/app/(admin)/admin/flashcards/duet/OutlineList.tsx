"use client";

import NoteDialog from "@/components/admin/NoteDialog";
import { Button } from "@/components/ui/button";
import type { OutlineRow } from "@/lib/flashcards/agent/outlines";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import { cn } from "@/lib/utils";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

const STATUS: Record<OutlineRow["status"], { label: string; style: string }> = {
  pending: { label: "Needs approval", style: "bg-amber-50 text-amber-800 ring-amber-200" },
  changes_requested: {
    label: "Sent back",
    style: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  approved: { label: "Approved", style: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Points in order, with a subheading wherever the group changes. */
function Topic({ topic }: { topic: NonNullable<OutlineRow["topics"]>[number] }) {
  return (
    <details className="group border-t border-slate-100 first:border-t-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-2 text-sm [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-90" />
        <span className="min-w-0 flex-1 text-slate-800">
          {topic.id} {topic.title}
        </span>
        <span className="shrink-0 text-xs text-slate-400">
          {count(topic.points.length, "point")}
        </span>
      </summary>
      <ul className="space-y-1.5 pb-3 pl-6 text-sm text-slate-600">
        {topic.points.map((point, index) => (
          <li key={point.id}>
            {point.group && point.group !== topic.points[index - 1]?.group && (
              <p className="pb-1 pt-2 font-medium text-slate-700">{point.group}</p>
            )}
            <div className="flex gap-3">
              <span className="w-14 shrink-0 text-slate-400">{point.id}</span>
              <span className="min-w-0 whitespace-pre-wrap break-words">{point.text}</span>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Outline({ outline }: { outline: OutlineRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [sendingBack, setSendingBack] = useState(false);
  const { id, revision, status, topics } = outline;
  const working = busy || refreshing;

  async function review(action: "approve" | "send_back", note = "") {
    setBusy(true);
    try {
      await flashcardsApi.reviewOutline(id, { action, revision, note });
      toast.success(action === "approve" ? "Approved" : "Sent back");
      setSendingBack(false);
      startRefresh(() => router.refresh());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-slate-900">
            {outline.subjectName} · {outline.board} {outline.level} · {outline.code}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {outline.years} · {count(outline.topicCount, "topic")},{" "}
            {count(outline.pointCount, "point")}
            {outline.reviewedBy && ` · ${outline.reviewedBy}`} ·{" "}
            <a
              href={outline.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 underline-offset-2 hover:underline"
            >
              Syllabus
            </a>
            {status !== "pending" && (
              <>
                {" · "}
                <Link
                  href={topics ? "/admin/flashcards/duet" : `/admin/flashcards/duet?open=${id}`}
                  scroll={false}
                  className="text-blue-600 underline-offset-2 hover:underline"
                >
                  {topics ? "Hide topics" : "Show topics"}
                </Link>
              </>
            )}
          </p>
          {outline.note && (
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-600">{outline.note}</p>
          )}
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
            STATUS[status].style,
          )}
        >
          {STATUS[status].label}
        </span>
      </div>

      {topics && (
        <div className="mt-2">
          {topics.map((topic) => (
            <Topic key={topic.id} topic={topic} />
          ))}
        </div>
      )}

      {status === "pending" && (
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => review("approve")} disabled={working}>
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSendingBack(true)}
            disabled={working}
          >
            Send back
          </Button>
          <NoteDialog
            open={sendingBack}
            onOpenChange={setSendingBack}
            title="Send back"
            description="Duet will see this note and can submit the outline again."
            placeholder="What's missing or wrong?"
            confirmLabel="Send back"
            noteRequired
            busy={busy}
            onConfirm={(note) => review("send_back", note)}
          />
        </div>
      )}
    </li>
  );
}

export default function OutlineList({ outlines }: { outlines: OutlineRow[] }) {
  return (
    <div className="mx-auto max-w-4xl space-y-5 tracking-normal">
      <div>
        <Link
          href="/admin/flashcards"
          className="text-sm text-slate-500 underline-offset-2 hover:underline"
        >
          Flashcards
        </Link>
        <h1 className="mt-1 text-xl font-semibold text-slate-900">Duet</h1>
        <p className="mt-1 text-sm text-slate-500">
          Compare each outline with the official syllabus. Once you approve it, Duet can write cards
          for it.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {outlines.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No outlines yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {outlines.map((outline) => (
              <Outline key={outline.id} outline={outline} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
