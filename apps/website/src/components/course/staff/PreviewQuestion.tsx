"use client";

import Question, { type Marking, quiet } from "@/components/practice/Question";
import type { SessionItem } from "@/lib/course/practice/session";
import type { AnswerInput, CheckResult, Feedback, PublicQuestion } from "@/lib/course/practice/types";
import { useState } from "react";
import { postStaff } from "./post";

/** The real question, marked as a student's would be. Nothing is saved or counted. */
export default function PreviewQuestion({ course, question, revision }: { course: string; question: PublicQuestion; revision: number }) {
  const { id, topicId, section, skill } = question;
  const fresh: SessionItem = { ref: { id, revision }, section, skill, seen: "new" };
  const [item, setItem] = useState(fresh);
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [invalid, setInvalid] = useState<Marking["invalid"]>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const marking: Marking = {
    session: null,
    feedback,
    invalid,
    failed: failed ? "check" : null,
    busy: busy ? "check" : null,
    elsewhere: {},
    explain: async () => {},
    hint: () => {
      setItem((i) => ({ ...i, hint: true }));
    },
    draft: (_, draft: AnswerInput) => {
      setInvalid(null);
      setItem((i) => ({ ...i, draft }));
    },
    submit: async (_, answer) => {
      setBusy(true);
      setFailed(false);
      setInvalid(null);
      const reply = await postStaff<CheckResult>("preview", { course, topicId, ref: id, revision, answer });
      setBusy(false);
      if (!reply.ok) return setFailed(true);
      if (!reply.data.valid) return setInvalid(reply.data);
      const { feedback } = reply.data;
      setItem((i) => ({ ...i, attempt: { submission: "preview", answer, correct: feedback.correct, hint: !!i.hint, at: 0 } }));
      setFeedback({ [id]: feedback });
    },
  };
  return (
    <Question
      practice={marking}
      item={item}
      question={question}
      onLeave={(event) => {
        event.preventDefault();
        window.open(event.currentTarget.getAttribute("href")!, "_blank", "noreferrer");
      }}
      after={() => (
        <button
          type="button"
          className={quiet}
          onClick={() => {
            setItem(fresh);
            setFeedback({});
          }}
        >
          Try another answer
        </button>
      )}
    />
  );
}
