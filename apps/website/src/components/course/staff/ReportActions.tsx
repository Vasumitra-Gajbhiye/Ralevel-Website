"use client";

import { useState } from "react";
import ActionDialog, { NoteField } from "./ActionDialog";
import { quiet } from "./ui";

type Props = { course: string; id: string };

export function ReportActions({ course, id }: Props) {
  const [note, setNote] = useState("");
  const [why, setWhy] = useState("");
  return (
    <>
      <ActionDialog
        path="reports"
        trigger="Mark as fixed"
        triggerClass={quiet}
        title="Is this fixed for students?"
        intro="Close it once the corrected version is approved, or the broken one is hidden."
        confirm="Yes, it’s fixed"
        done="Report closed."
        body={() => ({ course, id, status: "fixed", note })}
      >
        <NoteField label="What changed? (optional)" value={note} onChange={setNote} rows={2} />
      </ActionDialog>
      <ActionDialog
        path="reports"
        trigger="Nothing to change"
        triggerClass={quiet}
        title="Nothing needs to change?"
        confirm="Close it"
        done="Report closed."
        ready={!!why.trim()}
        body={() => ({ course, id, status: "dismissed", note: why })}
      >
        <NoteField label="Why is it right?" hint="So the next person who gets this report knows it was checked." value={why} onChange={setWhy} rows={2} />
      </ActionDialog>
    </>
  );
}

export const ReopenButton = ({ course, id }: Props) => (
  <ActionDialog
    path="reports"
    trigger="Open again"
    triggerClass={quiet}
    title="Open this report again?"
    confirm="Open it"
    done="Report opened again."
    body={() => ({ course, id, status: "open" })}
  />
);
