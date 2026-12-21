"use client";

import {
  DEVICE_LABELS,
  DEVICES,
  NOTE_MAX,
  OUTCOME_LABELS,
  OUTCOMES,
  TASKS,
  type Device,
  type Outcome,
  type Student,
  type StudyDoc,
  type TaskResult,
} from "@/lib/course/pilot-study";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { FormButtons, focusLater, HELP, InPlaceForm, Radios, RemoveButton, TextArea, Trouble, usePilotSend } from "./PilotStudy";
import { onDay, quiet, secondary } from "./ui";

export default function Students({ course, study }: { course: string; study: StudyDoc }) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const { send, busy, failure } = usePilotSend(course, study.version);
  const list = [...study.students].sort((a, b) => a.number - b.number);
  const close = (focus: string) => {
    setEditing(null);
    focusLater(focus);
  };

  return (
    <section aria-labelledby="students" className="mt-10">
      <h2 id="students" className="text-lg font-semibold text-slate-900">
        Students
      </h2>
      <p className="mt-1 text-sm text-slate-600">Five to eight volunteers each try three tasks on a phone while you watch. Add only what a real student did.</p>
      <details className="group/how mt-2">
        <summary className={`${quiet} cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden`}>
          How to run it
          <ChevronDown aria-hidden size={16} className="group-open/how:rotate-180 motion-safe:transition-transform" />
        </summary>
        <div className="mt-1 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm leading-relaxed text-slate-700 sm:px-5">
          <p>Say “we’re testing the site, not you”. Read out each task, then stay quiet. If you have to give a hint, choose “{OUTCOME_LABELS.helped}”.</p>
          <ol className="mt-4 space-y-4">
            {TASKS.map((task, i) => (
              <li key={task.short}>
                <h3 className="font-semibold text-slate-900">
                  Task {i + 1}: {task.short.toLowerCase()}
                </h3>
                <p className="mt-1 border-l-2 border-sky-200 pl-3 text-slate-800">“{task.say}”</p>
                <p className="mt-1.5">
                  <span className="font-medium text-slate-900">Did it alone if:</span> {task.alone}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-4">Finish by asking what they would take away.</p>
        </div>
      </details>
      <div className="mt-3">
        <Trouble failure={editing ? null : failure} />
      </div>
      {list.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {list.map((student) => (
            <li key={student.number} className="px-4 py-4 sm:px-5">
              {editing === student.number ? (
                <StudentForm course={course} version={study.version} student={student} onDone={() => close(`edit-student-${student.number}`)} />
              ) : (
                <>
                  <h3 className="font-semibold text-slate-900">
                    Student {student.number} · {DEVICE_LABELS[student.device]} · {onDay(student.at)}
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {TASKS.map((task, i) => (
                      <li key={task.short} className="text-sm text-slate-700">
                        <span className="font-medium text-slate-900">
                          Task {i + 1}, {task.short.toLowerCase()}:
                        </span>{" "}
                        {OUTCOME_LABELS[student.tasks[i].outcome]}
                        {student.tasks[i].note && <span className="mt-0.5 block whitespace-pre-wrap break-words border-l-2 border-sky-200 pl-3 text-slate-800">{student.tasks[i].note}</span>}
                      </li>
                    ))}
                  </ul>
                  {student.remove && (
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">
                      <span className="font-medium text-slate-900">Would take away:</span> {student.remove}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-x-5">
                    <button id={`edit-student-${student.number}`} type="button" className={quiet} onClick={() => setEditing(student.number)}>
                      Edit<span className="sr-only"> student {student.number}</span>
                    </button>
                    <RemoveButton
                      what="student"
                      label={`student ${student.number}`}
                      busy={busy}
                      onConfirm={() => void send({ action: "remove_student", number: student.number }, "Student removed.")}
                    />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        {editing === "new" ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
            <StudentForm course={course} version={study.version} onDone={() => close("add-student")} />
          </div>
        ) : (
          <button id="add-student" type="button" className={secondary} onClick={() => setEditing("new")}>
            Add a student
          </button>
        )}
      </div>
    </section>
  );
}

const blank = (): TaskResult => ({ outcome: "not_tried", note: "" });

function StudentForm({ course, version, student, onDone }: { course: string; version: number; student?: Student; onDone: () => void }) {
  const { send, busy, failure } = usePilotSend(course, version);
  const [device, setDevice] = useState<Device>(student?.device ?? "phone");
  const [tasks, setTasks] = useState<Student["tasks"]>(student?.tasks ?? [blank(), blank(), blank()]);
  const [remove, setRemove] = useState(student?.remove ?? "");
  const form = useId();
  const change = (i: number, part: Partial<TaskResult>) => setTasks((all) => all.map((t, j) => (i === j ? { ...t, ...part } : t)) as Student["tasks"]);

  return (
    <InPlaceForm
      title={student ? `Edit student ${student.number}` : "Add a student"}
      describedBy={`${form}-help`}
      onSubmit={async () => {
        const body = { device, tasks, remove };
        const ok = await send(student ? { action: "edit_student", number: student.number, ...body } : { action: "add_student", ...body }, student ? "Student saved." : "Student added.");
        if (ok) onDone();
      }}
    >
      <p id={`${form}-help`} className="text-sm text-slate-600">
        {HELP} Task 3 can be added on a later day.
      </p>
      <Radios legend="Device" name={`${form}-device`} value={device} options={DEVICES.map((id) => ({ id, label: DEVICE_LABELS[id] }))} onChange={setDevice} />
      {TASKS.map((task, i) => (
        <div key={task.short} className="space-y-3">
          <Radios
            legend={`Task ${i + 1}: ${task.title}`}
            name={`${form}-task-${i}`}
            value={tasks[i].outcome}
            options={OUTCOMES.map((id) => ({ id, label: OUTCOME_LABELS[id] }))}
            onChange={(outcome: Outcome) => change(i, { outcome })}
          />
          {(tasks[i].outcome !== "not_tried" || tasks[i].note) && (
            <TextArea label={`Task ${i + 1} note (optional)`} hint="What did they do, or where did they get stuck?" value={tasks[i].note} max={NOTE_MAX} onChange={(note) => change(i, { note })} />
          )}
        </div>
      ))}
      <TextArea label="What would they take away? (optional)" hint="Something they found confusing or didn’t need." value={remove} max={NOTE_MAX} onChange={setRemove} />
      <Trouble failure={failure} />
      <FormButtons busy={busy} confirm={student ? "Save student" : "Add student"} onCancel={onDone} stale={failure?.code === "stale"} />
    </InPlaceForm>
  );
}
