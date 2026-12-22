"use client";

import {
  addRetry,
  loadSeen,
  markSeen,
  openHint,
  type PracticeSession,
  rebase,
  recordAttempt,
  saveDraft,
  startSubmission,
  withdraw,
} from "@/lib/course/practice/session";
import type {
  AnswerInput,
  CheckResult,
  Feedback,
  LessonRef,
  PublicQuestion,
  SetResponse,
  WithdrawnQuestion,
} from "@/lib/course/practice/types";
import { useStudy } from "@/components/study/StudyAccount";
import { logAnswer } from "@/lib/course/practice/log";
import { unmarkable } from "@/lib/course/practice/unmarkable";
import { shortHash, track } from "@/lib/course/track";
import { clientNow } from "@/lib/study/clock";
import { SYNCED_EVENT } from "@/lib/study/device";
import { enqueue } from "@/lib/study/outbox";
import { browserTimeZone } from "@/lib/study/owner";
import { recordStudyDay } from "@/lib/study-days";
import { useCallback, useEffect, useRef, useState } from "react";

/** Works on plain http too, such as a phone opening a local preview. */
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export class PracticeError extends Error {
  constructor(readonly status: number) {
    super(`Practice request failed (${status})`);
  }
}

const TIMEOUT = 15_000;

export async function post<T>(path: "set" | "similar" | "questions" | "check" | "notebook", body: unknown): Promise<T> {
  const res = await fetch(`/api/practice/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  // 422 explains why an answer can't be marked, so it isn't a failure.
  if (!res.ok && res.status !== 422) throw new PracticeError(res.status);
  return res.json();
}

type Store = {
  /** What an account calls this set. */
  setId: (session: PracticeSession) => string;
  load: (id: string) => PracticeSession | null;
  /** `created` is true only for a set that has just been made. */
  save: (session: PracticeSession, created?: boolean) => boolean;
};

export type Invalid = { field: "choice" | "text" | "unit"; message: string };
/** `limit` means too many requests from one network. */
export type Failure = "check" | "similar" | "questions" | "limit";

const failure = (error: unknown, otherwise: Failure): Failure =>
  error instanceof PracticeError && error.status === 429 ? "limit" : otherwise;

/**
 * One set of questions: the saved record, the questions' text and the marking.
 * Every change starts from what is stored, so a second tab never undoes one.
 */
export function usePracticeSession(store: Store, initial: PublicQuestion[] = [], first: PracticeSession | null = null) {
  const [session, setSession] = useState<PracticeSession | null>(first);
  const [questions, setQuestions] = useState<Record<string, PublicQuestion>>(() =>
    Object.fromEntries(initial.map((q) => [q.id, q])),
  );
  const [lessons, setLessons] = useState<LessonRef[]>([]);
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [busy, setBusy] = useState<"check" | "similar" | "questions" | null>(null);
  const [invalid, setInvalid] = useState<Invalid | null>(null);
  const [failed, setFailed] = useState<Failure | null>(null);
  const [saving, setSaving] = useState(true);
  /** Questions whose first answer turned out to be from another device or tab. */
  const [elsewhere, setElsewhere] = useState<Record<string, true>>({});
  const { owner } = useStudy();
  // State is a render behind, so a quick second tap checks these instead.
  const latest = useRef<PracticeSession | null>(first);
  const working = useRef(false);
  /** Whether the last save worked. If not, what is stored is out of date. */
  const kept = useRef(true);
  const stored = useRef(store);
  useEffect(() => {
    stored.current = store;
  });

  const show = useCallback((next: PracticeSession | null) => {
    latest.current = next;
    setSession(next);
  }, []);

  const save = useCallback((next: PracticeSession, created?: boolean) => {
    kept.current = stored.current.save(next, created);
    setSaving(kept.current);
  }, []);

  const update = useCallback(
    (change: (session: PracticeSession) => PracticeSession) => {
      const mine = latest.current;
      if (!mine) return null;
      const saved = kept.current ? stored.current.load(mine.id) : null;
      const base = saved ? rebase(saved, mine) : mine;
      const next = change(base);
      if (next !== base) {
        const dated = { ...next, updatedAt: Date.now() };
        save(dated);
        show(dated);
        return dated;
      }
      show(base);
      return base;
    },
    [save, show],
  );

  // Another tab answered something.
  useEffect(() => {
    const sync = () => {
      const mine = latest.current;
      const saved = mine && stored.current.load(mine.id);
      if (saved && JSON.stringify(saved.items) !== JSON.stringify(mine.items)) {
        show(rebase(saved, mine));
      }
    };
    window.addEventListener("storage", sync);
    window.addEventListener(SYNCED_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(SYNCED_EVENT, sync);
    };
  }, [show]);

  const receive = useCallback((response: Pick<SetResponse, "questions" | "lessons">) => {
    setQuestions((known) => ({ ...known, ...Object.fromEntries(response.questions.map((q) => [q.id, q])) }));
    if (response.lessons.length) setLessons(response.lessons);
  }, []);

  /** Uses a set that was just made, with its questions already here. */
  const begin = useCallback(
    (next: PracticeSession, response?: SetResponse) => {
      if (response) receive(response);
      save(next, true);
      show(next);
    },
    [receive, save, show],
  );

  /** Fetches the text of a saved set. Withdrawn questions stop counting. */
  const open = useCallback(
    async (next: PracticeSession) => {
      show(next);
      setBusy("questions");
      setFailed(null);
      try {
        const response = await post<{ questions: (PublicQuestion | WithdrawnQuestion)[]; lessons: LessonRef[] }>("questions", {
          course: next.course,
          topics: next.topics,
          refs: next.items.map((item) => item.ref),
          explicitEdition: next.explicitEdition,
        });
        const gone = response.questions.filter((q): q is WithdrawnQuestion => "withdrawn" in q).map((q) => q.id);
        if (gone.length) update((s) => withdraw(s, gone));
        receive({ ...response, questions: response.questions.filter((q): q is PublicQuestion => !("withdrawn" in q)) });
      } catch (error) {
        setFailed(failure(error, "questions"));
      } finally {
        setBusy(null);
      }
    },
    [receive, show, update],
  );

  /** `record` is set for a first answer. Looking at old feedback saves nothing. */
  const request = useCallback((id: string, answer: AnswerInput, submission: string, record = false) => {
    const now = latest.current!;
    const current = now.items.map((item) => item.ref.id);
    const item = now.items.find((item) => item.ref.id === id)!;
    return post<CheckResult>("check", {
      course: now.course,
      id,
      revision: item.ref.revision,
      answer,
      submission,
      ...(record &&
        owner && {
          account: owner,
          set: stored.current.setId(now),
          order: item.ref.order,
          hint: !!item.hint,
          extra: !!item.retryOf,
          timeZone: browserTimeZone(),
        }),
      seen: loadSeen(owner).filter((seen) => !current.includes(seen)).slice(-400),
      current,
      explicitEdition: now.explicitEdition,
    });
  }, [owner]);

  /** Gets the feedback for an answer marked earlier. It changes nothing. */
  const explain = useCallback(
    async (id: string) => {
      const attempt = latest.current?.items.find((item) => item.ref.id === id)?.attempt;
      if (!attempt) return;
      setFailed(null);
      try {
        const result = await request(id, attempt.answer, attempt.submission);
        if (result.valid) setFeedback((known) => ({ ...known, [id]: result.feedback }));
      } catch (error) {
        if (error instanceof PracticeError && error.status === 410) update((s) => withdraw(s, [id]));
        else setFailed(failure(error, "check"));
      }
    },
    [request, update],
  );

  async function submit(id: string, answer: AnswerInput) {
    if (working.current) return;
    // Something that can't be marked is said here and now. Nothing is sent, so
    // there is no wait in which a correction could be lost.
    const question = questions[id];
    const problem = question && unmarkable(question, answer);
    if (problem) {
      setFailed(null);
      update((s) => saveIfNew(s, id, answer));
      setInvalid(problem);
      return;
    }
    working.current = true;
    setBusy("check");
    setInvalid(null);
    setFailed(null);
    // Saved before sending, so trying again repeats this submission.
    const started = update((s) => startSubmission(saveIfNew(s, id, answer), id, uuid()));
    const submission = started?.items.find((item) => item.ref.id === id)?.submission;
    /** Changes this set, even if the student has gone Back to another one. */
    const settle = (change: (session: PracticeSession) => PracticeSession) => {
      if (!started || latest.current?.id === started.id) return update(change);
      const saved = stored.current.load(started.id);
      if (saved) save(change(saved));
      return null;
    };
    try {
      // Another tab may have answered it already.
      if (!submission) return await explain(id);
      const result = await request(id, answer, submission, true);
      if (!result.valid) {
        setInvalid({ field: result.field, message: result.message });
        return;
      }
      const now = clientNow();
      // The account may already hold a first answer from another device. That one stands.
      const first = { answer, submission, feedback: result.feedback, ...result.recorded };
      const next = settle((s) => recordAttempt(s, id, first, result.recorded?.at ?? now));
      markSeen(owner, id, now);
      const item = started!.items.find((item) => item.ref.id === id)!;
      const set = stored.current.setId(started!);
      if (!owner) {
        const saved = (next ?? stored.current.load(started!.id))?.items.find((i) => i.ref.id === id);
        if (saved) logAnswer(started!.course, set, saved);
        recordStudyDay(null);
      } else if (!result.saved) {
        // Marked, but the account couldn't take it. It goes with the next sync.
        const { ref, hint, retryOf } = item;
        const { course } = started!;
        enqueue(owner, { type: "attempt", course, submission, set, id, revision: ref.revision, order: ref.order, answer, hint: !!hint, extra: !!retryOf, at: now });
      }
      if (result.recorded) setElsewhere((known) => ({ ...known, [id]: true }));
      track("practice_answer_checked", {
        id: submission,
        course: started!.course,
        source: item.review ? "review" : set === started!.id ? "set" : "lesson",
        outcome: result.feedback.correct ? "right" : "wrong",
        hint: !!item.hint,
        extra: !!item.retryOf,
        // A check inside a lesson is filed under the lesson's address, which is too much to record.
        set: set === started!.id ? set : `check-${shortHash(set)}`,
        skill: item.skill,
        fresh: item.seen === "new",
        ...(started!.topics.length === 1 && { topic: started!.topics[0] }),
      });
      const attempt = next?.items.find((item) => item.ref.id === id)?.attempt;
      if (!next || attempt?.submission === first.submission) setFeedback((known) => ({ ...known, [id]: result.feedback }));
      else await explain(id);
    } catch (error) {
      if (error instanceof PracticeError && error.status === 410) settle((s) => withdraw(s, [id]));
      else setFailed(failure(error, "check"));
    } finally {
      working.current = false;
      setBusy(null);
    }
  }

  /** Adds another question on the same idea and moves to it. */
  async function similar(id: string): Promise<boolean> {
    if (working.current || !latest.current) return false;
    working.current = true;
    setBusy("similar");
    setFailed(null);
    try {
      const { course, items, explicitEdition } = latest.current;
      const current = items.map((item) => item.ref.id);
      const response = await post<SetResponse>("similar", {
        course,
        id,
        current,
        account: owner ?? undefined,
        seen: loadSeen(owner).filter((seen) => !current.includes(seen)).slice(-400),
        explicitEdition,
      });
      if (!response.items.length) {
        setFeedback((known) => (known[id] ? { ...known, [id]: { ...known[id], similar: null } } : known));
        return false;
      }
      receive({ ...response, lessons: [] });
      // Not if the student has moved on in the meantime.
      update((s) => (s.items[s.index]?.ref.id === id ? addRetry(s, id, response.items[0]) : s));
      return true;
    } catch (error) {
      setFailed(failure(error, "similar"));
      return false;
    } finally {
      working.current = false;
      setBusy(null);
    }
  }

  return {
    session,
    questions,
    lessons,
    feedback,
    busy,
    invalid,
    failed,
    /** False when the browser refuses to store the set. */
    saving,
    elsewhere,
    begin,
    open,
    /** Shows a set without saving it or fetching anything. */
    adopt: show,
    update,
    submit,
    similar,
    explain,
    draft: (id: string, answer: AnswerInput) => {
      // What is being marked can't change until it comes back.
      if (working.current) return;
      setInvalid(null);
      setFailed(null);
      update((s) => saveDraft(s, id, answer));
    },
    hint: (id: string) => !working.current && update((s) => openHint(s, id)),
    clear: () => {
      setInvalid(null);
      setFailed(null);
    },
  };
}

/** Keeps the submission ID when the same answer is sent again. */
function saveIfNew(session: PracticeSession, id: string, answer: AnswerInput) {
  const draft = session.items.find((item) => item.ref.id === id)?.draft;
  return JSON.stringify(draft) === JSON.stringify(answer) ? session : saveDraft(session, id, answer);
}

export type Practice = ReturnType<typeof usePracticeSession>;
