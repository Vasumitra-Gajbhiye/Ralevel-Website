"use client";

import { Button } from "@/components/ui/button";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import type { CheckedCard } from "@/lib/flashcards/import/cards";
import { uploadImages } from "@/lib/flashcards/import/run";
import type { DeckSource } from "@/lib/validation/flashcards";
import { Check, Circle, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { TargetDeck } from "./ImportDialog";

/** One request's worth: a new deck, or the cards for an existing one. */
export type ImportJob = {
  id: string;
  title: string;
  description: string;
  topic: string;
  cards: CheckedCard[];
  state: "waiting" | "working" | "done" | "failed";
  /** Progress, warnings or the reason it failed. */
  message?: string;
  deckId?: string;
};

const ICONS = {
  waiting: <Circle className="h-4 w-4 text-slate-300" />,
  working: <Loader2 className="h-4 w-4 animate-spin text-blue-600" />,
  done: <Check className="h-4 w-4 text-emerald-600" />,
  failed: <X className="h-4 w-4 text-red-600" />,
};

export default function ResultStep({
  jobs,
  onJobs,
  running,
  onRunning,
  source,
  subject,
  target,
  uploaded,
  readImage,
  onImported,
  onBack,
  onClose,
}: {
  jobs: ImportJob[];
  onJobs: (update: (jobs: ImportJob[]) => ImportJob[]) => void;
  running: boolean;
  onRunning: (running: boolean) => void;
  source: DeckSource;
  subject: string;
  target?: TargetDeck;
  uploaded: Map<string, string>;
  readImage: (ref: string) => Promise<File>;
  onImported: () => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const started = useRef(false);

  async function run() {
    onRunning(true);
    for (const job of jobs.filter((j) => j.state !== "done")) {
      const update = (patch: Partial<ImportJob>) =>
        onJobs((current) => current.map((j) => (j.id === job.id ? { ...j, ...patch } : j)));
      update({ state: "working", message: undefined });
      try {
        const cards = await uploadImages(
          job.cards.map((item) => item.card),
          async (ref) => flashcardsApi.uploadImage(await readImage(ref)),
          uploaded,
          (done, total) => update({ message: `Uploading images, ${done} of ${total}` }),
        );
        const saved = target
          ? await flashcardsApi.addCards(target.id, { cards, source })
          : await flashcardsApi.create({
              subject,
              title: job.title,
              description: job.description,
              topic: job.topic,
              source,
              cards,
            });
        onImported();
        update({
          state: "done",
          deckId: saved.id,
          message: saved.warnings.join(" ") || undefined,
        });
      } catch (error) {
        update({ state: "failed", message: errorMessage(error) });
      }
    }
    onRunning(false);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
    // Runs once, when the step opens. Retries are started by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const failed = jobs.filter((job) => job.state === "failed").length;
  const done = jobs.filter((job) => job.state === "done");
  const cards = done.reduce((sum, job) => sum + job.cards.length, 0);
  const cardText = `${cards.toLocaleString("en")} ${cards === 1 ? "card" : "cards"}`;
  const deckText = (n: number) => `${n} ${n === 1 ? "deck" : "decks"}`;

  const summary = running
    ? "Importing. Keep this open until it's finished."
    : target
      ? failed
        ? "Nothing was added."
        : `Added ${cardText}.`
      : [
          done.length && `Imported ${deckText(done.length)} with ${cardText} as drafts.`,
          failed && `${deckText(failed)} didn't import.`,
        ]
          .filter(Boolean)
          .join(" ");

  return (
    <div className="min-w-0 space-y-4">
      <p role="status" className="text-sm text-slate-600">
        {summary}
      </p>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {jobs.map((job) => (
          <li key={job.id} className="flex items-start gap-3 p-3 text-sm">
            <span className="mt-0.5 shrink-0">{ICONS[job.state]}</span>
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium text-slate-900">{job.title || "This deck"}</p>
              {job.message && (
                <p className={job.state === "failed" ? "text-red-600" : "text-slate-500"}>
                  {job.message}
                </p>
              )}
            </div>
            {job.state === "done" && !target && job.deckId ? (
              <Link
                href={`/admin/flashcards/${job.deckId}`}
                className="shrink-0 text-blue-600 hover:underline"
              >
                Open
              </Link>
            ) : (
              <span className="shrink-0 text-slate-400">
                {job.cards.length} {job.cards.length === 1 ? "card" : "cards"}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        {!running && failed > 0 && (
          <>
            <Button type="button" variant="outline" onClick={onBack}>
              Back to cards
            </Button>
            <Button type="button" variant="outline" onClick={() => void run()}>
              Try again
            </Button>
          </>
        )}
        <Button
          type="button"
          onClick={onClose}
          disabled={running}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          Done
        </Button>
      </div>
    </div>
  );
}
