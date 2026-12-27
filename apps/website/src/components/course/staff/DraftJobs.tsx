"use client";

import { MAX_QUESTIONS } from "@/lib/course/content/draft-types";
import { useState } from "react";
import ActionDialog, { NoteField } from "./ActionDialog";
import { input, primary, quiet, secondary } from "./ui";

type Skill = { id: string; title: string };
type Section = { id: string; title: string; approved: boolean; skills: Skill[] };
type Recorded = Record<"questions" | "notes", { section: string; skills: string[] }>;

const row = "flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm leading-relaxed text-slate-800";
const box = "mt-0.5 size-5 shrink-0 accent-sky-700";

/** Asks for drafts for one section, with limits. A practice run plays recorded ones. */
export function StartJob({
  course,
  topicId,
  sections,
  recorded,
  busy,
  full,
  paid,
}: {
  course: string;
  topicId: string;
  sections: Section[];
  recorded?: Recorded;
  busy: boolean;
  full: boolean;
  /** False until the owner sets a spending limit. Then only a practice run can start. */
  paid: boolean;
}) {
  const [chosenRehearsal, setRehearsal] = useState(false);
  const rehearsal = !!recorded && (chosenRehearsal || !paid);
  const [kind, setKind] = useState<"questions" | "notes">("questions");
  const [id, setId] = useState(sections.find((s) => s.approved)?.id ?? sections[0].id);
  const [skills, setSkills] = useState<string[]>([]);
  const [task, setTask] = useState("");
  const [mistake, setMistake] = useState("");
  const [source, setSource] = useState("");

  // Only one section of each kind has a recording.
  const section = sections.find((s) => s.id === (rehearsal ? recorded[kind].section : id))!;
  const offered = rehearsal ? section.skills.filter((s) => recorded.questions.skills.includes(s.id)) : section.skills;
  const chosen = skills.filter((s) => offered.some((o) => o.id === s));
  const blocked = kind === "questions" && !section.approved;
  const why = busy ? "One job runs at a time. Let it finish or stop it first." : full ? "Review the AI drafts already waiting first." : null;

  if (why) return <p className="rounded-2xl border border-slate-200 px-5 py-4 text-sm text-slate-600">{why}</p>;
  return (
    <ActionDialog
      path="drafts"
      trigger="Ask for drafts"
      triggerClass={primary}
      title="Ask for drafts"
      confirm={rehearsal ? "Start the practice run" : "Start"}
      done={rehearsal ? "Practice run finished. See what happened below." : "Started. Claude Duet takes it the next time it runs."}
      ready={!blocked && (kind === "notes" || chosen.length > 0) && !!task.trim() && !!mistake.trim() && !!source.trim()}
      body={() => ({
        course,
        action: "start",
        topicId,
        section: section.id,
        kind,
        skills: kind === "notes" ? [] : chosen,
        rehearsal,
        brief: { task, mistake, source },
      })}
    >
      {recorded && <label className={row}>
        <input type="checkbox" className={box} checked={rehearsal} disabled={!paid} onChange={() => setRehearsal(!rehearsal)} />
        <span>
          Practice run
          <span className="block text-slate-500">
            Plays recorded drafts, some with mistakes, through the real checks. No AI is used.{!paid && " Paid drafting is switched off, so this is the only kind that can start."}
          </span>
        </span>
      </label>}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-900">What to write</legend>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {(["questions", "notes"] as const).map((k) => (
            <label
              key={k}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-sm font-medium focus-within:ring-2 focus-within:ring-sky-600 ${kind === k ? "bg-white text-sky-800 shadow-sm" : "text-slate-600"}`}
            >
              <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
              {k === "questions" ? "Questions" : "New notes"}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium text-slate-900">
        Section
        <select className={`${input} mt-1.5 min-h-11 font-normal`} value={section.id} disabled={rehearsal} onChange={(e) => setId(e.target.value)}>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      {blocked && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Approve the “{section.title}” notes first. Questions are written from notes a person has checked.
        </p>
      )}
      {kind === "questions" && !blocked && (
        <fieldset>
          <legend className="text-sm font-medium text-slate-900">One question each on, up to {MAX_QUESTIONS}</legend>
          {offered.map((s) => (
            <label key={s.id} className={row}>
              <input
                type="checkbox"
                className={box}
                checked={chosen.includes(s.id)}
                disabled={!chosen.includes(s.id) && chosen.length >= MAX_QUESTIONS}
                onChange={() => setSkills(chosen.includes(s.id) ? chosen.filter((v) => v !== s.id) : [...chosen, s.id])}
              />
              {s.title[0].toUpperCase() + s.title.slice(1)}
            </label>
          ))}
        </fieldset>
      )}
      <NoteField label="What should students be able to do?" value={task} onChange={setTask} rows={2} />
      <NoteField label="Which mistake should it teach against?" value={mistake} onChange={setMistake} rows={2} />
      <NoteField label="Which source may it use?" hint="Such as a syllabus page. It never copies exam questions." value={source} onChange={setSource} rows={1} />
    </ActionDialog>
  );
}

export function PauseButton({ course, paused }: { course: string; paused: boolean }) {
  const [reason, setReason] = useState("");
  return paused ? (
    <ActionDialog path="drafts" trigger="Start drafting again" title="Start drafting again?" confirm="Yes" done="Drafting is on." body={() => ({ course, action: "resume" })} />
  ) : (
    <ActionDialog
      path="drafts"
      trigger="Pause all drafting"
      triggerClass={secondary}
      title="Pause all drafting?"
      intro="Nothing new is written or saved until someone turns it back on. Drafts already waiting for review stay."
      confirm="Pause"
      done="Drafting is paused."
      body={() => ({ course, action: "pause", reason })}
    >
      <NoteField label="Why? (optional)" value={reason} onChange={setReason} rows={2} />
    </ActionDialog>
  );
}

export const CancelButton = ({ course, jobId }: { course: string; jobId: string }) => (
  <ActionDialog
    path="drafts"
    trigger="Stop the rest"
    triggerClass={quiet}
    title="Stop the rest of this job?"
    intro="Drafts already sent for review stay in the queue."
    confirm="Stop it"
    done="Job stopped."
    body={() => ({ course, action: "cancel", jobId })}
  />
);

export const RetryButton = ({ course, jobId, taskId }: { course: string; jobId: string; taskId: string }) => (
  <ActionDialog
    path="drafts"
    trigger="Try again"
    triggerClass={quiet}
    title="Try this one again?"
    intro="It starts over with the reasons it failed, and gets three more tries."
    confirm="Try again"
    done="Trying again."
    body={() => ({ course, action: "retry", jobId, taskId })}
  />
);
