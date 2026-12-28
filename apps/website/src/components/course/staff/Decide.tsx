"use client";

import { CHECKLIST, REASONS, type ActiveItemKind, type Reason } from "@/lib/course/content/types";
import { itemHref } from "@/lib/course/content/staff-urls";
import { Check } from "lucide-react";
import { useState } from "react";
import ActionDialog, { NoteField } from "./ActionDialog";
import { plural, primary, quiet, secondary } from "./ui";
import { useActiveSeconds } from "./useActiveSeconds";

export type Target = { course: string; kind: ActiveItemKind; topicId: string; ref: string; version: number };

const box = "mt-0.5 size-5 shrink-0 rounded accent-sky-700";
const row = "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg py-2 text-sm leading-relaxed text-slate-800";

/** Approve this exact version, or send it back. Stays at the bottom of the page. */
export function DecideBar({
  target,
  revision,
  own,
  visible,
  next,
}: {
  target: Target;
  revision: number;
  /** The reviewer wrote it too. */
  own: boolean;
  /** Students can see a version now. */
  visible: boolean;
  /** What to review after this. */
  next: string;
}) {
  const seconds = useActiveSeconds();
  const checks = CHECKLIST[target.kind];
  const plan = target.kind === "plan";
  const [ticked, setTicked] = useState<number[]>([]);
  const [praise, setPraise] = useState("");
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [fix, setFix] = useState("");
  const [hide, setHide] = useState(false);
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <div className="sticky bottom-4 z-20 mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg shadow-slate-900/5 backdrop-blur sm:px-5">
      <p className="text-sm text-slate-600">Version {revision} needs a decision</p>
      <div className="flex flex-wrap gap-3">
        <ActionDialog
          trigger="Ask for changes"
          title="What needs to change?"
          confirm="Send it back"
          done="Sent back with your notes."
          next={next}
          ready={reasons.length > 0 && fix.trim().length > 0}
          body={() => ({ ...target, action: "request_changes", revision, reasons, note: fix, hide, seconds: seconds() })}
        >
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-900">What’s wrong</legend>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {(Object.keys(REASONS) as Reason[]).map((id) => (
                <label key={id} className={row}>
                  <input type="checkbox" className={box} checked={reasons.includes(id)} onChange={() => setReasons(toggle(reasons, id))} />
                  {REASONS[id]}
                </label>
              ))}
            </div>
          </fieldset>
          <NoteField label="What to fix" hint="Whoever fixes it sees this first." value={fix} onChange={setFix} />
          {visible && (
            <label className={row}>
              <input type="checkbox" className={box} checked={hide} onChange={() => setHide(!hide)} />
              <span>
                Also hide what students have now
                <span className="block text-slate-500">For a mistake that is already in front of them.</span>
              </span>
            </label>
          )}
        </ActionDialog>
        <ActionDialog
          trigger={
            <>
              <Check aria-hidden size={17} />
              Approve
            </>
          }
          triggerClass={primary}
          title={`Approve version ${revision}?`}
          intro={
            <>
              {plan
                ? "This approves the outline only. The sections and questions are written from it next, and each needs its own approval."
                : "Students get it within about five minutes. Your name and today’s date go with it."}
              {own && (
                <span className="mt-2 block rounded-xl bg-amber-50 px-4 py-3 text-amber-950">
                  You wrote this version. If you can, ask someone else to check it instead.
                </span>
              )}
            </>
          }
          confirm="Approve"
          done={plan ? "Plan approved. Writing can start." : `Version ${revision} approved. Students have it within about five minutes.`}
          next={next}
          ready={ticked.length === checks.length}
          body={() => ({ ...target, action: "approve", revision, checked: true, seconds: seconds(), ...(praise.trim() && { note: praise }) })}
        >
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-900">Tick what you’ve checked</legend>
            {checks.map((check, i) => (
              <label key={check} className={row}>
                <input type="checkbox" className={box} checked={ticked.includes(i)} onChange={() => setTicked(toggle(ticked, i))} />
                {check}
              </label>
            ))}
          </fieldset>
          <NoteField label="Note (optional)" value={praise} onChange={setPraise} rows={2} />
        </ActionDialog>
      </div>
    </div>
  );
}

export function RestoreButton({ target, revision }: { target: Target; revision: number }) {
  const [note, setNote] = useState("");
  return (
    <ActionDialog
      trigger="Restore"
      triggerClass={quiet}
      title={`Go back to version ${revision}?`}
      intro="Within about five minutes students get this version again, under a new number. Nothing is deleted."
      confirm="Restore it"
      done={`Version ${revision} is back. Students have it within about five minutes.`}
      next={itemHref(target)}
      ready={!!note.trim()}
      body={() => ({ ...target, action: "restore", revision, note })}
    >
      <NoteField label="Why?" value={note} onChange={setNote} rows={2} />
    </ActionDialog>
  );
}

export function HideButton({ target, answers }: { target: Target; answers: number }) {
  const [reason, setReason] = useState("");
  const question = target.kind === "question";
  return (
    <ActionDialog
      trigger="Hide from students"
      triggerClass={quiet}
      title={question ? "Hide this question?" : `Hide this ${target.kind}?`}
      intro={
        question
          ? `No new practice set has it from now on, and answers to it stop counting for or against anyone. ${answers ? `${plural(answers, "saved answer")} will change.` : "No saved answers use it."}`
          : target.kind === "plan" ? "Students will see the older notes and lose access to this topic’s questions." : "Students will see the older notes. Questions that link to this section stay."
      }
      confirm="Hide it"
      done="Hidden. Pages students already use can show it for about five minutes more."
      ready={!!reason.trim()}
      body={() => ({ ...target, action: "hide", reason })}
    >
      <NoteField label="What’s wrong with it?" value={reason} onChange={setReason} rows={2} />
    </ActionDialog>
  );
}

export function ShowButton({ target }: { target: Target }) {
  const [note, setNote] = useState("");
  return (
    <ActionDialog
      trigger="Show it again"
      triggerClass={quiet}
      title="Show this to students again?"
      intro="Only do this if there was nothing wrong with it. If there was a mistake, edit it and send the new version for review."
      confirm="Show it"
      done="Students can see it again."
      ready={!!note.trim()}
      body={() => ({ ...target, action: "show", note })}
    >
      <NoteField label="Why was it right?" value={note} onChange={setNote} rows={2} />
    </ActionDialog>
  );
}

/** A second reviewer records that they checked this exact version themselves. */
export function ConfirmButton({ target, revision }: { target: Target; revision: number }) {
  const seconds = useActiveSeconds();
  const checks = CHECKLIST[target.kind];
  const [ticked, setTicked] = useState<number[]>([]);
  const [note, setNote] = useState("");
  return (
    <ActionDialog
      trigger="Record my own check"
      title={`You checked version ${revision} yourself?`}
      intro="Only if you didn’t write it. Your name and today’s date go with this exact version. If it changes, your check no longer counts."
      confirm="Record it"
      done={`Your check of version ${revision} is recorded.`}
      ready={ticked.length === checks.length}
      body={() => ({ ...target, action: "note", noteKind: "independent", revision, checked: true, seconds: seconds(), ...(note.trim() && { note }) })}
    >
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-900">Tick what you’ve checked</legend>
        {checks.map((check, i) => (
          <label key={check} className={row}>
            <input
              type="checkbox"
              className={box}
              checked={ticked.includes(i)}
              onChange={() => setTicked(ticked.includes(i) ? ticked.filter((t) => t !== i) : [...ticked, i])}
            />
            {check}
          </label>
        ))}
      </fieldset>
      <NoteField label="Note (optional)" value={note} onChange={setNote} rows={2} />
    </ActionDialog>
  );
}

/** A reviewer says why something counted twice should count: a different question, or a block that teaches two points. */
export function ReasonButton({
  target,
  revision,
  noteKind,
  about,
  label,
}: {
  target: Target;
  revision: number;
  noteKind: "distinct" | "shared";
  about: string;
  /** What it is being compared with, in words. */
  label: string;
}) {
  const [note, setNote] = useState("");
  const distinct = noteKind === "distinct";
  return (
    <ActionDialog
      trigger={distinct ? `Say why it differs from ${label}` : `Say why ${label} teaches both`}
      triggerClass={quiet}
      title={distinct ? `A different question from ${label}?` : `Does ${label} teach both points?`}
      intro={
        distinct
          ? "Only if a student who has done one still has to think to do the other. Changing the numbers, the object or the direction is not enough."
          : "Only if it really shows both ideas worked through. Your reason is kept with this exact version."
      }
      confirm="Record the reason"
      done="Recorded. It counts again while this version stays."
      ready={note.trim().length >= 20}
      body={() => ({ ...target, action: "note", noteKind, about, revision, note })}
    >
      <NoteField label="Why?" hint="A sentence the next reviewer can judge." value={note} onChange={setNote} rows={3} />
    </ActionDialog>
  );
}

export function SubmitFigure({ target }: { target: Target }) {
  return <ActionDialog trigger="Send for review" title="Send this figure for review?" confirm="Send" done="Sent for review."
    body={() => ({ ...target, action: "submit_figure" })} />;
}
