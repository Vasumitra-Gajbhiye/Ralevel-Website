"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  checkCards,
  MAX_IMPORT_CARDS,
  type CheckedCard,
  type ParsedDeck,
} from "@/lib/flashcards/import/cards";
import type { AnkiReader } from "@/lib/flashcards/import/anki/client";
import type { CardInput, DeckSource } from "@/lib/validation/flashcards";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import CheckStep from "./CheckStep";
import ResultStep, { type ImportJob } from "./ResultStep";
import SourceStep from "./SourceStep";

export type Subject = { slug: string; name: string };

/** The deck being added to. Without one, each imported deck becomes a new deck. */
export type TargetDeck = {
  id: string;
  subject: string;
  topic: string;
  cards: CardInput[];
};

export type CheckedDeck = {
  id: string;
  title: string;
  description: string;
  topic: string;
  cards: CheckedCard[];
};

const STEPS = {
  source: "Choose a source",
  check: "Check the cards",
  result: "Import",
};

export default function ImportDialog({
  subjects,
  target,
  onClose,
}: {
  subjects: Subject[];
  target?: TargetDeck;
  onClose: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<keyof typeof STEPS>("source");
  const [subject, setSubject] = useState(target?.subject ?? "");
  const [topic, setTopic] = useState(target?.topic ?? "");
  const [source, setSource] = useState<DeckSource>("import");
  const [decks, setDecks] = useState<CheckedDeck[]>([]);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [running, setRunning] = useState(false);
  const changedSomething = useRef(false);

  // Holds the open Anki file, whose images are read while importing.
  const anki = useRef<AnkiReader | null>(null);
  useEffect(() => () => anki.current?.close(), []);
  const uploaded = useRef(new Map<string, string>());

  function check(parsed: ParsedDeck[], from: DeckSource) {
    // Into a deck, everything goes to that one.
    const merged = target ? [{ title: "", cards: parsed.flatMap((deck) => deck.cards) }] : parsed;
    const total = merged.reduce((sum, deck) => sum + deck.cards.length, 0);
    if (total === 0) return void toast.error("There are no cards to import");
    if (total > MAX_IMPORT_CARDS) {
      return void toast.error(
        `Import ${MAX_IMPORT_CARDS.toLocaleString("en")} cards at a time at most`,
      );
    }

    const checked = merged.map((deck: ParsedDeck, index): CheckedDeck => ({
      id: `deck-${index}`,
      title: deck.title,
      description: deck.description ?? "",
      topic: deck.topic || (from === "ai" ? topic.trim() : ""),
      cards: checkCards(deck.cards, `deck-${index}`, target?.cards),
    }));
    uploaded.current = new Map();
    setDecks(checked);
    setChosen(
      new Set(checked.flatMap((deck) => deck.cards.filter((c) => !c.issue).map((c) => c.id))),
    );
    setSource(from);
    setStep("check");
  }

  function close() {
    if (running) return void toast("Wait for the import to finish");
    if (changedSomething.current) router.refresh();
    onClose();
  }

  /** Cards that made it in are gone from the check step, so they can't go in twice. */
  function backToCheck() {
    const done = new Set(
      jobs.filter((job) => job.state === "done").flatMap((job) => job.cards.map((card) => card.id)),
    );
    const left = new Set([...chosen].filter((id) => !done.has(id)));
    setDecks((current) =>
      current
        // A deck is finished once it has nothing left but skipped cards.
        .filter(
          (deck) =>
            deck.cards.some((c) => left.has(c.id)) || !deck.cards.some((c) => done.has(c.id)),
        )
        .map((deck) => ({
          ...deck,
          cards: deck.cards.filter((card) => !done.has(card.id)),
        })),
    );
    setChosen(left);
    setStep("check");
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto tracking-normal sm:max-w-2xl"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{target ? "Import into this deck" : "Import decks"}</DialogTitle>
          <DialogDescription>
            Step {Object.keys(STEPS).indexOf(step) + 1} of 3 · {STEPS[step]}
          </DialogDescription>
        </DialogHeader>

        {/* Stays mounted, so going back keeps what was typed. */}
        <div hidden={step !== "source"}>
          <SourceStep
            subjects={subjects}
            lockSubject={Boolean(target)}
            subject={subject}
            onSubject={setSubject}
            topic={topic}
            onTopic={setTopic}
            anki={anki}
            onParsed={check}
          />
        </div>
        {step === "check" && (
          <CheckStep
            decks={decks}
            onDecks={setDecks}
            chosen={chosen}
            onChosen={setChosen}
            subjects={subjects}
            subject={subject}
            onSubject={setSubject}
            target={target}
            onBack={() => setStep("source")}
            onImport={(next) => {
              setJobs(next);
              setStep("result");
            }}
          />
        )}
        {step === "result" && (
          <ResultStep
            jobs={jobs}
            onJobs={setJobs}
            running={running}
            onRunning={setRunning}
            source={source}
            subject={subject}
            target={target}
            uploaded={uploaded.current}
            readImage={(ref) => {
              if (!anki.current) throw new Error("Choose the Anki file again");
              return anki.current.image(ref);
            }}
            onImported={() => {
              changedSomething.current = true;
            }}
            onBack={backToCheck}
            onClose={close}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
