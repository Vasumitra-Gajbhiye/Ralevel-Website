"use client";

import { Busy } from "@/components/ui/spinner";
import { DECISION_LABELS, DECISIONS, DECISION_NOTE_MAX, PROBLEM_LABELS, SERIOUS_HELP, TITLE_MAX, type DecisionKind, type PilotAction, type Problem, type ProblemStatus, type StudyDoc } from "@/lib/course/pilot-study";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { postStaff } from "./post";
import { input, onDay, Pill, primary, Problem as Failure, quiet, secondary } from "./ui";

export type Failed = { error: string; problems?: string[]; code?: string };
type Sent = PilotAction extends infer A ? (A extends unknown ? Omit<A, "course" | "version"> : never) : never;

export const HELP = "Don’t write names or anything that identifies them.";

/** Sends one action, says it worked and refreshes the page. Keeps the failure so a form can show it beside what was typed. */
export function usePilotSend(course: string, version: number) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failed | null>(null);

  async function send(action: Sent, done: string) {
    if (busy) return false;
    setBusy(true);
    setFailure(null);
    const reply = await postStaff("pilot", { ...action, course, version });
    setBusy(false);
    if (!reply.ok) {
      setFailure(reply);
      return false;
    }
    toast.success(done);
    router.refresh();
    return true;
  }
  return { send, busy, failure, clear: () => setFailure(null) };
}

/** What went wrong, with a way to reload when someone else changed things first. */
export function Trouble({ failure }: { failure: Failed | null }) {
  if (!failure) return null;
  return (
    <div className="space-y-3">
      <Failure {...failure} />
      {failure.code === "stale" && (
        <button type="button" className={primary} onClick={() => window.location.reload()}>
          Reload
        </button>
      )}
    </div>
  );
}

/** Puts focus back on something after a form closes, once the page has settled. */
export const focusLater = (id: string) => setTimeout(() => document.getElementById(id)?.focus(), 0);

/** A form that opens in place. Its heading takes focus so a screen reader starts at the top. */
export function InPlaceForm({ title, describedBy, onSubmit, children }: { title: string; describedBy?: string; onSubmit: () => void; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => heading.current?.focus(), []);
  return (
    <form
      aria-labelledby={id}
      aria-describedby={describedBy}
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <h3 id={id} ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none">
        {title}
      </h3>
      {children}
    </form>
  );
}

export function Radios<T extends string>({
  legend,
  hint,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  hint?: string;
  name: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const hintId = useId();
  return (
    <fieldset aria-describedby={hint ? hintId : undefined}>
      <legend className="text-sm font-medium text-slate-900">{legend}</legend>
      {hint && (
        <p id={hintId} className="mt-0.5 text-xs text-slate-500">
          {hint}
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-x-6">
        {options.map((option) => (
          <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-slate-800">
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="size-5 shrink-0 accent-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function TextArea({ label, hint, value, max, rows = 2, onChange }: { label: string; hint?: string; value: string; max: number; rows?: number; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-900">
        {label}
      </label>
      <textarea id={id} rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} className={input} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormButtons({ busy, confirm, onCancel, stale }: { busy: boolean; confirm: string; onCancel: () => void; stale: boolean }) {
  return (
    <div className="flex flex-wrap gap-3">
      {!stale && (
        <button className={primary} disabled={busy}>
          {busy ? <Busy>Saving…</Busy> : confirm}
        </button>
      )}
      <button type="button" className={secondary} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

/** A button that asks once more before it does something that can't be undone. */
export function RemoveButton({ what, label, busy, onConfirm }: { what: string; label: string; busy: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={quiet} onClick={() => setAsking(true)}>
        Remove<span className="sr-only"> {label}</span>
      </button>
    );
  }
  return (
    <span role="group" aria-label={`Remove ${label}?`} className="flex flex-wrap items-center gap-x-4">
      <span className="text-sm text-slate-700">Remove this {what}? It can’t be undone.</span>
      <button type="button" className={quiet} disabled={busy} onClick={onConfirm}>
        Yes, remove
      </button>
      <button type="button" className={quiet} onClick={() => setAsking(false)}>
        Keep
      </button>
    </span>
  );
}

/* --------------------------------- Problems -------------------------------- */

const NEXT: Record<ProblemStatus, { label: string; status: ProblemStatus }[]> = {
  open: [{ label: "Mark as fixed", status: "fixed" }],
  fixed: [
    { label: "Mark as tried again", status: "checked" },
    { label: "Open again", status: "open" },
  ],
  checked: [{ label: "Open again", status: "open" }],
};

export function Problems({ course, study }: { course: string; study: StudyDoc }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const { send, busy, failure } = usePilotSend(course, study.version);
  const list = study.problems;
  const run = (action: Sent, done: string) => void send(action, done);
  const close = (focus: string) => {
    setEditing(null);
    focusLater(focus);
  };

  return (
    <section aria-labelledby="problems" className="mt-10">
      <h2 id="problems" className="text-lg font-semibold text-slate-900">
        Problems
      </h2>
      <p className="mt-1 text-sm text-slate-600">Put the most important first. The top three have to be fixed and tried again by a student.</p>
      {list.length === 0 && editing !== "new" && <p className="mt-4 text-sm text-slate-600">No problems yet. Add anything that went wrong or confused a student.</p>}
      <div className="mt-3">
        <Trouble failure={editing ? null : failure} />
      </div>
      {list.length > 0 && (
        <ol className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {list.map((problem, i) => (
            <li key={problem.id} className="px-4 py-3 sm:px-5">
              {editing === problem.id ? (
                <ProblemForm course={course} version={study.version} problem={problem} onDone={() => close(`edit-problem-${problem.id}`)} />
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <span className="w-5 shrink-0 text-sm font-semibold tabular-nums text-slate-500">{i + 1}.</span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium text-slate-900">{problem.title}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                        <Pill className={problem.status === "checked" ? "bg-emerald-50 text-emerald-800" : problem.status === "fixed" ? "bg-sky-50 text-sky-800" : "bg-slate-100 text-slate-700"}>{PROBLEM_LABELS[problem.status]}</Pill>
                        {problem.serious && <Pill className="bg-amber-50 text-amber-900">Serious</Pill>}
                        <span>Added {onDay(problem.at)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-5 sm:pl-8">
                    {NEXT[problem.status].map(({ label, status }) => (
                      <button key={status} type="button" className={quiet} disabled={busy} onClick={() => run({ action: "set_problem_status", id: problem.id, status }, `Marked as ${PROBLEM_LABELS[status].toLowerCase()}.`)}>
                        {label}
                        <span className="sr-only">: {problem.title}</span>
                      </button>
                    ))}
                    {i > 0 && (
                      <button type="button" className={quiet} disabled={busy} onClick={() => run({ action: "move_problem_up", id: problem.id }, "Moved up.")}>
                        Move up<span className="sr-only">: {problem.title}</span>
                      </button>
                    )}
                    <button id={`edit-problem-${problem.id}`} type="button" className={quiet} onClick={() => setEditing(problem.id)}>
                      Edit<span className="sr-only">: {problem.title}</span>
                    </button>
                    <RemoveButton what="problem" label={problem.title} busy={busy} onConfirm={() => run({ action: "remove_problem", id: problem.id }, "Problem removed.")} />
                  </div>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4">
        {editing === "new" ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
            <ProblemForm course={course} version={study.version} onDone={() => close("add-problem")} />
          </div>
        ) : (
          <button id="add-problem" type="button" className={secondary} onClick={() => setEditing("new")}>
            Add a problem
          </button>
        )}
      </div>
    </section>
  );
}

function ProblemForm({ course, version, problem, onDone }: { course: string; version: number; problem?: Problem; onDone: () => void }) {
  const { send, busy, failure } = usePilotSend(course, version);
  const [title, setTitle] = useState(problem?.title ?? "");
  const [serious, setSerious] = useState(problem?.serious ?? false);
  const seriousId = useId();
  return (
    <InPlaceForm
      title={problem ? "Edit this problem" : "Add a problem"}
      onSubmit={async () => {
        const body = { title, serious };
        const ok = await send(problem ? { action: "edit_problem", id: problem.id, ...body } : { action: "add_problem", ...body }, problem ? "Problem saved." : "Problem added.");
        if (ok) onDone();
      }}
    >
      <TextArea label="What went wrong?" hint={HELP} value={title} max={TITLE_MAX} onChange={setTitle} />
      <div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-900">
          <input
            type="checkbox"
            checked={serious}
            onChange={(e) => setSerious(e.target.checked)}
            aria-describedby={seriousId}
            className="size-5 shrink-0 accent-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          />
          This is serious
        </label>
        <p id={seriousId} className="ml-[30px] text-xs text-slate-500">
          {SERIOUS_HELP}.
        </p>
      </div>
      <Trouble failure={failure} />
      <FormButtons busy={busy} confirm={problem ? "Save problem" : "Add problem"} onCancel={onDone} stale={failure?.code === "stale"} />
    </InPlaceForm>
  );
}

/* --------------------------------- Decision -------------------------------- */

export function DecisionPanel({ course, study, canReview, ready }: { course: string; study: StudyDoc; canReview: boolean; ready: boolean }) {
  const [open, setOpen] = useState(false);
  const { decision } = study;
  const close = () => {
    setOpen(false);
    focusLater("record-decision");
  };
  return (
    <section aria-labelledby="decision" className="mt-10">
      <h2 id="decision" className="text-lg font-semibold text-slate-900">
        Decision
      </h2>
      <p className="mt-1 text-sm text-slate-600">This records an opinion only. It doesn’t publish anything or switch anything on.</p>
      {decision && (
        <div className="mt-3 border-l-2 border-sky-200 pl-4">
          <p className="font-medium text-slate-900">{DECISION_LABELS[decision.decision]}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">{decision.note}</p>
          <p className="mt-1 text-sm text-slate-500">
            {decision.by.name}, {onDay(decision.at)}
          </p>
        </div>
      )}
      {!decision && !canReview && <p className="mt-3 text-sm text-slate-600">Nobody has decided yet. A reviewer will record it.</p>}
      {canReview && (
        <div className="mt-4">
          {open ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
              <DecisionForm course={course} version={study.version} ready={ready} onDone={close} />
            </div>
          ) : (
            <button id="record-decision" type="button" className={secondary} onClick={() => setOpen(true)}>
              {decision ? "Record a new decision" : "Record a decision"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function DecisionForm({ course, version, ready, onDone }: { course: string; version: number; ready: boolean; onDone: () => void }) {
  const { send, busy, failure } = usePilotSend(course, version);
  const [decision, setDecision] = useState<DecisionKind>("wait");
  const [note, setNote] = useState("");
  return (
    <InPlaceForm
      title="Record a decision"
      onSubmit={async () => {
        if (await send({ action: "decide", decision, note }, "Decision recorded.")) onDone();
      }}
    >
      <Radios
        legend="What do you decide?"
        hint={ready ? undefined : "“Grow” needs every check above to be met."}
        name="decision"
        value={decision}
        options={DECISIONS.map((id) => ({ id, label: DECISION_LABELS[id] }))}
        onChange={setDecision}
      />
      <TextArea label="Why?" value={note} max={DECISION_NOTE_MAX} rows={3} onChange={setNote} />
      <Trouble failure={failure} />
      <FormButtons busy={busy} confirm="Record decision" onCancel={onDone} stale={failure?.code === "stale"} />
    </InPlaceForm>
  );
}
