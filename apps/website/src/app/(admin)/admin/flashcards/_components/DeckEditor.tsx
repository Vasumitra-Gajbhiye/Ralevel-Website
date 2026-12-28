"use client";

import { Spinner } from "@/components/ui/spinner";
import NoteDialog from "@/components/admin/NoteDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DeckChecks } from "@/lib/flashcards/agent/review";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import { diffCards } from "@/lib/flashcards/diff";
import { canAct, canDelete, canEdit, type DeckState, type DeckViewer } from "@/lib/flashcards/rules";
import type { AdminDeck, DeckDetails } from "@/lib/flashcards/types";
import { cn } from "@/lib/utils";
import {
  deckUpdateSchema,
  FLASHCARD_BOARDS,
  FLASHCARD_LEVELS,
  flashcardIssue,
  MAX_CARDS_PER_DECK,
  type DeckAction,
  type DeckUpdate,
} from "@/lib/validation/flashcards";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ArrowLeft, ChevronDown, MoreHorizontal, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import CardEditor from "./CardEditor";
import { DeckStatusBadge, SourceLabel } from "./DeckBadges";
import DeckHistory from "./DeckHistory";
import DeckPreview from "./DeckPreview";
import { emptyCard, isBlankCard, toCard, toEditorCard, type EditorCard } from "./editorCards";
import { Field, Select, SubjectSelect } from "./fields";
import { LazyImportDialog } from "./import/ImportButton";

type Details = DeckDetails & { subject: string };
type Confirm = "unpublish" | "discard" | "delete";

const CONFIRM_TEXT: Record<Confirm, { title: string; body: string; button: string }> = {
  unpublish: {
    title: "Take this deck down?",
    body: "Students won't see it any more. The cards stay here, and you can publish it again.",
    button: "Take down",
  },
  discard: {
    title: "Discard unpublished changes?",
    body: "The deck goes back to the version students see now. This can't be undone.",
    button: "Discard",
  },
  delete: {
    title: "Delete this deck?",
    body: "The deck and all its cards will be removed for good.",
    button: "Delete",
  },
};

const DONE: Record<DeckAction, string> = {
  submit: "Sent for review",
  withdraw: "Withdrawn. You can edit it again.",
  request_changes: "Sent back to the author",
  publish: "Published",
  unpublish: "Taken down",
  discard: "Changes discarded",
};

export default function DeckEditor({
  deck,
  subjects,
  checks,
  viewer,
}: {
  deck: AdminDeck;
  subjects: { slug: string; name: string }[];
  checks: DeckChecks | null;
  viewer: DeckViewer;
}) {
  const router = useRouter();
  const [details, setDetails] = useState<Details>({
    subject: deck.subject,
    title: deck.title,
    description: deck.description,
    board: deck.board,
    level: deck.level,
    topic: deck.topic,
  });
  const [cards, setCards] = useState<EditorCard[]>(() => deck.cards.map(toEditorCard));
  const [revision, setRevision] = useState(deck.revision);
  const [status, setStatus] = useState(deck.status);

  const reviewing = deck.status === "in_review";
  const state: DeckState = {
    status,
    isLive: Boolean(deck.live),
    everLive: deck.everLive,
    cardCount: cards.length,
    submittedByUserId: deck.submittedBy?.userId ?? null,
  };
  const editable = canEdit(state, viewer);

  const [tab, setTab] = useState<"cards" | "preview">(reviewing ? "preview" : "cards");
  const [openId, setOpenId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{ id: string; message: string } | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  /** What is being done to the deck, so only the button pressed shows a spinner. */
  const [working, setWorking] = useState<string | null>(null);
  const busy = working !== null;
  const [confirming, setConfirming] = useState<Confirm | null>(null);
  const [askingChanges, setAskingChanges] = useState(false);
  const [importing, setImporting] = useState(false);

  /* ------------------------------ Unsaved work ----------------------------- */

  const content = useMemo(() => cards.map(toCard).filter((card) => !isBlankCard(card)), [cards]);
  const snapshot = useMemo(() => JSON.stringify([details, content]), [details, content]);
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = snapshot !== savedSnapshot;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Saves, and returns the new revision, or null if something needs fixing. */
  async function save(): Promise<number | null> {
    const payload = { ...details, revision, cards: content };
    const parsed = deckUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      const [first] = parsed.error.issues;
      const index = first.path[0] === "cards" ? Number(first.path[1]) : NaN;
      const card = content[index];
      if (card) {
        setTab("cards");
        setOpenId(card.id);
        setCardError({ id: card.id, message: first.message });
        requestAnimationFrame(() =>
          document.getElementById(`card-${card.id}`)?.scrollIntoView({ block: "center" }),
        );
      } else {
        toast.error(flashcardIssue(parsed.error));
      }
      return null;
    }

    const result = await flashcardsApi.save(deck.id, parsed.data as DeckUpdate);
    setCardError(null);
    // New cards get their permanent ids; anything typed meanwhile is kept.
    const ids = new Map(content.map((card, i) => [card.id, result.cardIds[i]]));
    const rename = (id: string) => ids.get(id) ?? id;
    setCards((current) => current.map((card) => ({ ...card, id: rename(card.id) })));
    setOpenId((current) => current && rename(current));
    setSavedSnapshot(
      JSON.stringify([details, content.map((card) => ({ ...card, id: rename(card.id) }))]),
    );
    setRevision(result.revision);
    if (status === "published") setStatus("draft");
    for (const warning of result.warnings) toast.warning(warning);
    return result.revision;
  }

  async function run(what: string, work: () => Promise<void>) {
    setWorking(what);
    try {
      await work();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setWorking(null);
    }
  }

  const saveOnly = () =>
    run("save", async () => {
      if ((await save()) !== null) toast.success("Saved");
    });

  /** Imported cards are added to the saved deck, so save first. */
  const openImport = () =>
    run("import", async () => {
      if (dirty && (await save()) === null) return;
      setImporting(true);
    });

  const act = (action: DeckAction, note = "") =>
    run(action, async () => {
      let current = revision;
      const savesFirst = action === "submit" || action === "publish" || action === "request_changes";
      if (dirty && editable && savesFirst) {
        const saved = await save();
        if (saved === null) return;
        current = saved;
      }
      await flashcardsApi.act(deck.id, action, current, note);
      toast.success(DONE[action]);
      setAskingChanges(false);
      router.refresh();
    });

  const remove = () =>
    run("remove", async () => {
      await flashcardsApi.remove(deck.id);
      toast.success("Deck deleted");
      setSavedSnapshot(snapshot);
      router.push("/admin/flashcards");
    });

  /* --------------------------------- Cards --------------------------------- */

  const changeCard = useCallback((id: string, update: (card: EditorCard) => EditorCard) => {
    setCards((current) => current.map((card) => (card.id === id ? update(card) : card)));
    setCardError((current) => (current?.id === id ? null : current));
  }, []);

  const toggleCard = useCallback(
    (id: string) => setOpenId((current) => (current === id ? null : id)),
    [],
  );

  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  const addAfter = useCallback((id: string | null) => {
    const current = cardsRef.current;
    if (current.length >= MAX_CARDS_PER_DECK) {
      toast.error(`A deck can have ${MAX_CARDS_PER_DECK} cards at most`);
      return;
    }
    const at = id ? current.findIndex((card) => card.id === id) + 1 : current.length;
    const card = emptyCard(current[at - 1]?.type);
    setCards([...current.slice(0, at), card, ...current.slice(at)]);
    setOpenId(card.id);
  }, []);

  const deleteCard = useCallback((id: string) => {
    const index = cardsRef.current.findIndex((card) => card.id === id);
    const card = cardsRef.current[index];
    if (!card) return;
    setCards((current) => current.filter((c) => c.id !== id));
    if (isBlankCard(toCard(card))) return;
    toast("Card deleted", {
      action: {
        label: "Undo",
        onClick: () =>
          setCards((current) => [...current.slice(0, index), card, ...current.slice(index)]),
      },
    });
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setCards((current) =>
      arrayMove(
        current,
        current.findIndex((card) => card.id === active.id),
        current.findIndex((card) => card.id === over.id),
      ),
    );
  }

  const changes = useMemo(
    () => (deck.live ? diffCards(deck.live.cards, content).changes : null),
    [deck.live, content],
  );

  /* ---------------------------------- View --------------------------------- */

  // Edits make a published deck publishable again before they're even saved.
  const actionState: DeckState = {
    ...state,
    status: dirty && status === "published" ? "draft" : status,
    cardCount: content.length,
  };
  const menu = [
    canAct("withdraw", state, viewer) && { label: "Withdraw", run: () => act("withdraw") },
    canAct("discard", state, viewer) && {
      label: "Discard changes",
      run: () => setConfirming("discard"),
    },
    canAct("unpublish", state, viewer) && {
      label: "Take down",
      run: () => setConfirming("unpublish"),
    },
    { label: "History", run: () => setShowHistory(true) },
    canDelete(state, viewer) && {
      label: "Delete deck",
      run: () => setConfirming("delete"),
      danger: true,
    },
  ].filter((item) => item !== false);

  const set = (patch: Partial<Details>) => setDetails((current) => ({ ...current, ...patch }));
  const subjectName = subjects.find((s) => s.slug === details.subject)?.name ?? details.subject;
  const primaryClass = "bg-blue-600 text-white hover:bg-blue-700";

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24 tracking-normal">
      <Link
        href="/admin/flashcards"
        onClick={(e) => {
          if (dirty && !window.confirm("Leave without saving your changes?")) e.preventDefault();
        }}
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Flashcards
      </Link>

      <div className="sticky top-0 z-20 -mx-2 flex flex-wrap items-center gap-2 bg-gray-50/95 px-2 py-2 max-md:top-[61px]">
        <div className="min-w-0 flex-1 basis-40">
          <input
            aria-label="Deck title"
            value={details.title}
            onChange={(e) => set({ title: e.target.value })}
            readOnly={!editable}
            maxLength={120}
            placeholder="Deck title"
            className="w-full truncate rounded bg-transparent text-xl font-semibold text-slate-900 outline-none focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-slate-300"
          />
        </div>
        <DeckStatusBadge status={status} isLive={state.isLive} />
        <SourceLabel source={deck.source} duet={checks !== null} />
        <div className="flex gap-2 max-sm:order-1">
          {editable && (dirty || !reviewing) && (
            <Button variant="outline" onClick={saveOnly} disabled={busy || !dirty}>
              {working === "save" && <Spinner />}
              Save
            </Button>
          )}
          {canAct("submit", actionState, viewer) && (
            <Button onClick={() => act("submit")} disabled={busy} className={primaryClass}>
              {working === "submit" && <Spinner />}
              Submit for review
            </Button>
          )}
          {canAct("request_changes", actionState, viewer) && (
            <Button variant="outline" onClick={() => setAskingChanges(true)} disabled={busy}>
              Request changes
            </Button>
          )}
          {canAct("publish", actionState, viewer) && (
            <Button onClick={() => act("publish")} disabled={busy} className={primaryClass}>
              {working === "publish" && <Spinner />}
              {reviewing ? "Approve & publish" : "Publish"}
            </Button>
          )}
        </div>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="More actions" disabled={busy}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="tracking-normal">
            {menu.map((item) => (
              <DropdownMenuItem
                key={item.label}
                onSelect={item.run}
                className={cn("danger" in item && "text-red-600 focus:text-red-700")}
              >
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {reviewing && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {viewer.canPublish
            ? `${deck.submittedBy?.name ?? "Someone"} sent this for review. Check every answer before you approve it.`
            : "This deck is in review, so it's read-only until a reviewer looks at it."}
        </p>
      )}
      {status === "changes_requested" && deck.reviewNote && (
        <div className="rounded-lg bg-orange-50 px-4 py-3 text-sm text-orange-900">
          <p className="font-medium">Changes requested</p>
          <p className="mt-1 whitespace-pre-wrap">{deck.reviewNote}</p>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((open) => !open)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm"
        >
          <span className="font-medium text-slate-900">Details</span>
          <span className="min-w-0 flex-1 truncate text-slate-500">
            {[subjectName, details.board, details.level, details.topic].filter(Boolean).join(" · ")}
          </span>
          <ChevronDown
            className={cn("h-4 w-4 text-slate-400 transition-transform", showDetails && "rotate-180")}
          />
        </button>
        {showDetails && (
          <fieldset
            disabled={!editable}
            className="grid gap-4 border-t border-slate-100 p-4 sm:grid-cols-2"
          >
            <Field label="Subject">
              <SubjectSelect
                subjects={subjects}
                value={details.subject}
                onChange={(subject) => set({ subject })}
                disabled={state.isLive}
              />
            </Field>
            <Field label="Topic">
              <Input
                value={details.topic}
                onChange={(e) => set({ topic: e.target.value })}
                maxLength={80}
                placeholder="Waves"
              />
            </Field>
            <Field label="Exam board">
              <Select value={details.board} onChange={(e) => set({ board: e.target.value })}>
                <option value="">Any board</option>
                {FLASHCARD_BOARDS.map((board) => (
                  <option key={board}>{board}</option>
                ))}
              </Select>
            </Field>
            <Field label="Level">
              <Select value={details.level} onChange={(e) => set({ level: e.target.value })}>
                <option value="">AS and A2</option>
                {FLASHCARD_LEVELS.map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </Select>
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <Textarea
                value={details.description}
                onChange={(e) => set({ description: e.target.value })}
                maxLength={500}
                rows={2}
              />
            </Field>
          </fieldset>
        )}
      </section>

      <div className="flex items-center gap-4">
        {editable ? (
          <div className="inline-flex rounded-lg bg-slate-200/60 p-0.5 text-sm font-medium">
            {(["cards", "preview"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
                className={cn(
                  "rounded-md px-3 py-1",
                  tab === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
                )}
              >
                {value === "cards" ? "Edit" : "Preview"}
              </button>
            ))}
          </div>
        ) : null}
        <span className="text-sm text-slate-500">
          {content.length} {content.length === 1 ? "card" : "cards"}
        </span>
      </div>

      {!editable || tab === "preview" ? (
        <DeckPreview
          cards={content}
          live={deck.live?.cards ?? null}
          checks={checks}
          checkedCards={deck.cards}
        />
      ) : (
        <div className="space-y-3">
          {cards.length > 0 && (
            <DndContext
              id="deck-cards"
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={cards.map((card) => card.id)}
                strategy={verticalListSortingStrategy}
              >
                <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {cards.map((card, index) => (
                    <CardEditor
                      key={card.id}
                      card={card}
                      index={index}
                      open={openId === card.id}
                      change={changes?.get(card.id) ?? null}
                      error={cardError?.id === card.id ? cardError.message : null}
                      onToggle={toggleCard}
                      onChange={changeCard}
                      onDelete={deleteCard}
                      onAddAfter={addAfter}
                    />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => addAfter(null)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-3 text-sm font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900"
            >
              <Plus className="h-4 w-4" /> Add card
              <span className="font-normal text-slate-400">⌘↵</span>
            </button>
            <button
              type="button"
              onClick={openImport}
              disabled={busy}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-5 py-3 text-sm font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
            >
              {working === "import" ? <Spinner /> : <Upload className="h-4 w-4" />} Import
            </button>
          </div>
        </div>
      )}

      <NoteDialog
        open={askingChanges}
        onOpenChange={setAskingChanges}
        title="Request changes"
        description="The author sees your note and can send the deck back when it's fixed."
        placeholder="What needs fixing?"
        confirmLabel="Send back"
        noteRequired
        busy={busy}
        onConfirm={(note) => act("request_changes", note)}
      />

      {importing && (
        <LazyImportDialog
          subjects={subjects}
          target={{ id: deck.id, subject: details.subject, topic: details.topic, cards: content }}
          onClose={() => setImporting(false)}
        />
      )}

      <DeckHistory open={showHistory} onOpenChange={setShowHistory} events={deck.history} />

      <AlertDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        {confirming && (
          <AlertDialogContent className="tracking-normal">
            <AlertDialogHeader>
              <AlertDialogTitle>{CONFIRM_TEXT[confirming].title}</AlertDialogTitle>
              <AlertDialogDescription>{CONFIRM_TEXT[confirming].body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => (confirming === "delete" ? remove() : act(confirming))}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {CONFIRM_TEXT[confirming].button}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
