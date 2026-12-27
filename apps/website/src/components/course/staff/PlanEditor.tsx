"use client";

import { useState } from "react";
import ActionDialog, { NoteField } from "./ActionDialog";
import type { Target } from "./Decide";
import { input } from "./ui";
import { itemHref } from "@/lib/course/content/staff-urls";

export default function PlanEditor({ target, initial }: { target: Target; initial: string }) {
  const [text, setText] = useState(initial);
  const [note, setNote] = useState("");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    // The text is often incomplete while someone is typing.
  }
  const valid = !!body && typeof body === "object" && !Array.isArray(body);
  return (
    <ActionDialog
      trigger={target.version ? "Edit plan" : "New plan"}
      title={`Topic ${target.topicId} plan`}
      confirm="Send for review"
      done="Plan sent for review."
      next={itemHref(target)}
      ready={valid && !!note.trim()}
      body={() => ({ ...target, action: "submit", body, note })}
    >
      <label className="block text-sm">
        Plan in JSON
        <textarea className={`${input} mt-2 font-mono`} rows={16} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {!valid && <p className="text-sm text-rose-700">Enter a complete JSON object.</p>}
      <NoteField label="What changed?" value={note} onChange={setNote} rows={2} />
    </ActionDialog>
  );
}
