"use client";

// The staff editor for one lesson section or one question. Teachers use it, so
// it asks for words and numbers in boxes and never shows the stored format.

import { Busy } from "@/components/ui/spinner";
import { STAFF_BASE, editHref, itemHref } from "@/lib/course/content/staff-urls";
import type { Body, ActiveItemKind, QuestionBody, SectionBody } from "@/lib/course/content/types";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { bodyJson, normaliseDraft } from "./editor-model";
import Diff from "./Diff";
import { Confirm, FocusContext } from "./EditorFields";
import EditorPreview, { Safe } from "./EditorPreview";
import EditorQuestion, { type QuestionContext, type SectionOption } from "./EditorQuestion";
import EditorSection from "./EditorSection";
import Md from "./Md";
import { postStaff } from "./post";
import { Problem, input, primary, quiet, secondary } from "./ui";

export type EditorProps = {
  course: string;
  kind: ActiveItemKind;
  topicId: string;
  itemRef: string;
  version: number;
  hasDraft: boolean;
  /** A question nobody has saved yet. */
  isNew: boolean;
  /** The body to start from, as stored. It may be unfinished. */
  initial: unknown;
  /** What this is compared with: what students have now, or the latest revision. */
  compare: { label: string; body: Body } | null;
  syllabusUrl: string;
  /** Every syllabus point of the topic, with its statement. */
  points: { id: string; summary: string }[];
  /** The points a section covers. A question covers the ones ticked. */
  sectionPoints: string[];
  skills: QuestionContext["skills"];
  misconceptions: QuestionContext["misconceptions"];
  sections: SectionOption[];
  /** For a section: the questions that link to each of its blocks. */
  linked: Record<string, string[]>;
  anchors?: string[];
};

type Trouble = { error: string; problems?: string[]; stale?: boolean };

/* ------------------------------ Unsaved text ------------------------------ */

const prefixOf = (p: EditorProps) => `staff-editor:${p.course}:${p.kind}:${p.topicId}:${p.itemRef}:v`;

function storedOffer(prefix: string, current: string): string | null {
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      const text = key?.startsWith(prefix) ? sessionStorage.getItem(key) : null;
      if (text && text !== current) return text;
    }
  } catch {
    // Storage can be blocked. The editor works without it.
  }
  return null;
}

function forget(prefix: string) {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix)) sessionStorage.removeItem(key);
  } catch {
    // Nothing to clear.
  }
}

/* ------------------------------ Wide screens ------------------------------ */

const WIDE = "(min-width: 1280px)";
const onWide = (notify: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const useWide = () =>
  useSyncExternalStore(
    onWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );

/* --------------------------------- Editor --------------------------------- */

export default function Editor(props: EditorProps) {
  const { course, kind, topicId, compare } = props;
  // A new question keeps the ref it was given, even if the page is refreshed behind it.
  const [itemRef] = useState(props.itemRef);
  const router = useRouter();
  const wide = useWide();
  const target = { kind, topicId, ref: itemRef };
  const prefix = prefixOf({ ...props, itemRef });

  const [start] = useState(() => normaliseDraft(props.initial, kind));
  const [body, setBody] = useState<Body>(start);
  const [savedJson, setSavedJson] = useState(() => bodyJson(start));
  const [version, setVersion] = useState(props.version);
  const [hasDraft, setHasDraft] = useState(props.hasDraft);
  const [isNew, setIsNew] = useState(props.isNew);
  const [busy, setBusy] = useState<"save" | "submit" | "discard" | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [note, setNote] = useState("");
  const [source, setSource] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const [showChanges, setShowChanges] = useState(false);
  const [offer, setOffer] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const json = useMemo(() => bodyJson(body), [body]);
  const dirty = json !== savedJson;
  const deferred = useDeferredValue(body);
  const key = `${prefix}${version}`;

  /* Focus lands where the writer was working after a list changes. */
  const pendingFocus = useRef<string | null>(null);
  const focusSoon = useCallback((at: string) => {
    pendingFocus.current = at;
  }, []);
  useEffect(() => {
    const at = pendingFocus.current;
    if (!at) return;
    pendingFocus.current = null;
    document.querySelector<HTMLElement>(`[data-focus="${at}"]`)?.focus();
  });

  /* Unsaved text from an earlier visit, and a warning before leaving. */
  useEffect(() => {
    const found = storedOffer(prefix, bodyJson(start));
    if (found) setOffer(found);
  }, [prefix, start]);

  useEffect(() => {
    if (offer) return;
    const timer = window.setTimeout(() => {
      try {
        if (dirty) sessionStorage.setItem(key, json);
        else sessionStorage.removeItem(key);
      } catch {
        // Not being able to keep a copy is fine.
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [offer, dirty, json, key]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* A problem takes focus, so it is read and seen. */
  const troubleRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (trouble) troubleRef.current?.focus();
  }, [trouble]);

  async function send(action: "save" | "submit" | "discard") {
    if (busy) return;
    if (action === "submit" && !note.trim()) {
      setTrouble({ error: "Say what you changed before sending it." });
      noteRef.current?.focus();
      return;
    }
    const sent = bodyJson(body);
    setBusy(action);
    setTrouble(null);
    const reply = await postStaff<{ version: number }>("items", {
      course,
      kind,
      topicId,
      ref: itemRef,
      version,
      action,
      ...(action !== "discard" && { body: JSON.parse(sent) }),
      ...(action === "submit" && { note: note.trim(), source: source.trim() }),
    });
    setBusy(null);
    if (!reply.ok) {
      setTrouble({ error: reply.error, problems: reply.problems, stale: reply.code === "stale" });
      return;
    }
    setVersion(reply.data.version);
    forget(prefix);
    if (action === "save") {
      setSavedJson(sent);
      setHasDraft(true);
      setJustSaved(true);
      if (isNew) {
        // Reloading now carries on with this draft instead of starting another.
        window.history.replaceState(null, "", editHref(target));
        setIsNew(false);
      }
      return;
    }
    setSavedJson(sent);
    // A question nobody ever sent is gone once its draft is.
    router.push(action === "discard" && !compare ? STAFF_BASE : itemHref(target));
    router.refresh();
  }

  const question = kind === "question" ? (body as QuestionBody) : null;
  const covered = question ? question.points : props.sectionPoints;
  const mixUps = useMemo(() => Object.fromEntries(props.misconceptions.map((m) => [m.id, m.label])), [props.misconceptions]);
  const unsaved = dirty ? "Unsaved changes" : "";
  const saved = justSaved && !dirty && !busy ? "Saved" : "";

  const sourceView = (
    <SourceList points={props.points.filter((p) => covered.includes(p.id))} order={covered} url={props.syllabusUrl} />
  );
  const preview = <EditorPreview body={deferred} id={itemRef} mixUps={mixUps} stale={deferred !== body} />;

  return (
    <FocusContext.Provider value={focusSoon}>
      <div className="space-y-6">
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start">
          <div className="min-w-0 space-y-4">
            {offer && (
              <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
                <p>You have changes from earlier that were never saved.</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={primary}
                    onClick={() => {
                      try {
                        setBody(normaliseDraft(JSON.parse(offer), kind));
                      } catch {
                        // An unreadable copy is left behind.
                      }
                      setOffer(null);
                    }}
                  >
                    Restore your unsaved changes
                  </button>
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => {
                      forget(prefix);
                      setOffer(null);
                    }}
                  >
                    Not now
                  </button>
                </div>
              </div>
            )}

            {compare && (
              <div className="space-y-3">
                <button type="button" aria-expanded={showChanges} className={quiet} onClick={() => setShowChanges((v) => !v)}>
                  {showChanges ? "Hide what changed" : "What changed"}
                </button>
                {showChanges && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <p className="text-sm text-slate-500">Compared with {compare.label}. Red was removed, green was added.</p>
                    <Safe resetKey={JSON.stringify(deferred)} message="This can’t be compared yet. Finish the fields you are on and it will appear.">
                      <Diff before={compare.body} after={deferred} />
                    </Safe>
                  </div>
                )}
              </div>
            )}

            {question ? (
              <EditorQuestion
                body={question}
                onChange={setBody}
                context={{ skills: props.skills, misconceptions: props.misconceptions, points: props.points, sections: props.sections }}
              />
            ) : (
              <EditorSection body={body as SectionBody} onChange={setBody} linked={props.linked} anchors={props.anchors} />
            )}

            <div ref={troubleRef} tabIndex={-1} className="scroll-mb-48 space-y-3 outline-none">
              {trouble && (
                <>
                  <Problem error={trouble.error} problems={trouble.problems} />
                  {trouble.stale && (
                    <div className="space-y-2">
                      <p className="text-sm text-slate-600">What you typed is still here, and a copy is kept in this browser. Reload to get the latest, then restore it.</p>
                      <button type="button" className={secondary} onClick={() => window.location.reload()}>
                        Reload
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {wide ? (
            <aside aria-label="Syllabus and preview" className="sticky top-4 max-h-[calc(100dvh-2rem)] space-y-8 overflow-y-auto pb-4 pr-1">
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Check it against</h2>
                {sourceView}
              </section>
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Preview</h2>
                <p className="text-sm text-slate-500">From the text on this page, saved or not.</p>
                {preview}
              </section>
            </aside>
          ) : (
            <div className="space-y-3">
              <details className="rounded-2xl border border-slate-200 bg-white">
                <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-slate-900">Check it against</summary>
                <div className="px-4 pb-4">{sourceView}</div>
              </details>
              <details className="rounded-2xl border border-slate-200 bg-white" onToggle={(e) => setPreviewOpen(e.currentTarget.open)}>
                <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-slate-900">Preview</summary>
                <div className="space-y-3 px-4 pb-4">
                  <p className="text-sm text-slate-500">From the text on this page, saved or not.</p>
                  {previewOpen && preview}
                </div>
              </details>
            </div>
          )}
        </div>

        <div className="sticky bottom-3 z-20 space-y-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:p-4 xl:mr-[28rem]">
          {reviewing && (
            <div className="max-h-[50vh] space-y-4 overflow-y-auto">
              <div className="space-y-1.5">
                <label htmlFor="editor-note" className="block text-sm font-medium text-slate-900">
                  What did you change?
                </label>
                <textarea
                  id="editor-note"
                  ref={noteRef}
                  rows={3}
                  autoFocus
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className={`${input} resize-y`}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="editor-source" className="block text-sm font-medium text-slate-900">
                  Where did you check it? <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input id="editor-source" type="text" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Such as a syllabus page or a textbook" className={input} />
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {reviewing ? (
              <>
                <button type="button" className={primary} disabled={!!busy} onClick={() => send("submit")}>
                  {busy === "submit" ? <Busy>Sending…</Busy> : "Send for review"}
                </button>
                <button type="button" className={secondary} disabled={!!busy} onClick={() => setReviewing(false)}>
                  Not yet
                </button>
              </>
            ) : (
              <>
                <button type="button" className={secondary} disabled={!!busy || !dirty} onClick={() => send("save")}>
                  {busy === "save" ? <Busy>Saving…</Busy> : "Save draft"}
                </button>
                <button type="button" className={primary} disabled={!!busy} onClick={() => setReviewing(true)}>
                  Send for review
                </button>
                {hasDraft && (
                  <button type="button" className={quiet} disabled={!!busy} onClick={() => setDiscarding(true)}>
                    Discard draft
                  </button>
                )}
              </>
            )}
            <p className="ml-auto text-sm text-slate-500" role="status" aria-live="polite">
              {saved || unsaved}
            </p>
          </div>
        </div>

        <Confirm
          open={discarding}
          onOpenChange={setDiscarding}
          title="Discard this draft?"
          description={<p>Your unsent changes are thrown away. What students have now stays as it is.</p>}
          confirm="Discard draft"
          onConfirm={() => {
            setDiscarding(false);
            void send("discard");
          }}
        />
      </div>
    </FocusContext.Provider>
  );
}

function SourceList({ points, order, url }: { points: { id: string; summary: string }[]; order: readonly string[]; url: string }) {
  const sorted = [...points].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return (
    <div className="space-y-3 text-sm">
      {sorted.length === 0 ? (
        <p className="text-slate-500">No syllabus point is chosen yet.</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((p) => (
            <li key={p.id} className="flex gap-3">
              <span className="mt-0.5 shrink-0 font-mono text-xs text-slate-500">{p.id}</span>
              <div className="min-w-0 flex-1 text-slate-700">
                <Md>{p.summary}</Md>
              </div>
            </li>
          ))}
        </ul>
      )}
      <a href={url} target="_blank" rel="noreferrer" className={`${quiet} text-sm`}>
        Open the official syllabus
      </a>
    </div>
  );
}
