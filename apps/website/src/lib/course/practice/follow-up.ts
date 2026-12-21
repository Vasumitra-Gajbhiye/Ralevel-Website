// What a student should be asked again, and when. Pure and client-safe. It is
// worked out from their answers every time, so a guest and an account follow
// the same rules, and saving an answer twice can never change the result.

import { addDays } from "@/lib/study/days";

/**
 * - `first`: a new question in a set or lesson.
 * - `retry`: an extra question straight after a miss.
 * - `repeat`: a question answered before.
 * - `delayed`: a new question on a missed idea, once its check was due.
 */
export const ATTEMPT_KINDS = ["first", "retry", "repeat", "delayed"] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];

/** The parts of an answer these rules read. */
export type AttemptFacts = {
  question: string;
  revision?: number;
  correct: boolean;
  /** Whether the hint was open first. */
  hint: boolean;
  misconception?: string;
  at: number;
  /** The student's local day when they answered, as YYYY-MM-DD. */
  day: string;
  /** Worked out from the answers before it. */
  kind?: AttemptKind;
};

export type FollowUp = {
  status: "open" | "cleared";
  /** The day of the latest miss. */
  missedOn: string;
  /** The mix-up the latest miss showed, when it showed one. */
  misconception?: string;
  /** The first day a new question on this can clear it. */
  due: string;
  /** Right on a later day, but with the hint, so it is checked once more. */
  hinted?: true;
  clearedOn?: string;
};

/**
 * The state of one skill after these answers. A miss opens it, however many
 * there are, and sets the check for the next day. Only a new question, answered
 * right without the hint once the check is due, clears it. An extra question
 * straight after a miss never does, whenever it is answered. `withdrawn`
 * questions had a mistake, so missing one says nothing about the student. One
 * they got right still counts, because our mistake shouldn't cost them.
 */
export function followUp(
  attempts: readonly AttemptFacts[],
  withdrawn: (question: string, revision: number) => boolean = () => false,
): FollowUp | null {
  const answered = new Set<string>();
  let state = null as FollowUp | null;
  for (const a of [...attempts].sort((x, y) => x.at - y.at)) {
    const fresh = !answered.has(a.question);
    answered.add(a.question);
    if (!a.correct) {
      if (withdrawn(a.question, a.revision ?? 1)) continue;
      state = {
        status: "open",
        missedOn: a.day,
        due: addDays(a.day, 1),
        ...(a.misconception && { misconception: a.misconception }),
      };
    } else if (state?.status === "open" && fresh && a.kind !== "retry" && a.day >= state.due) {
      state = a.hint
        ? { ...state, due: addDays(a.day, 1), hinted: true }
        : { ...state, status: "cleared", clearedOn: a.day };
    }
  }
  return state;
}

export const isDue = (state: FollowUp | null, today: string) => state?.status === "open" && state.due <= today;

/** What kind of answer this is, given everything answered on the same skill before it. */
export function kindOf(
  before: readonly AttemptFacts[],
  answer: { question: string; day: string; extra?: boolean },
  withdrawn?: (question: string, revision: number) => boolean,
): AttemptKind {
  if (before.some((a) => a.question === answer.question)) return "repeat";
  if (answer.extra) return "retry";
  return isDue(followUp(before, withdrawn), answer.day) ? "delayed" : "first";
}

/** The kinds that say how a student did on a question they hadn't seen or been led into. */
export const isEvidence = (kind: AttemptKind) => kind === "first" || kind === "delayed";

/** "today", "yesterday" or "on 3 March", for a day that has been. */
export function dayWording(day: string, today: string): string {
  if (day >= today) return "today";
  if (day === addDays(today, -1)) return "yesterday";
  return `on ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))}`;
}
