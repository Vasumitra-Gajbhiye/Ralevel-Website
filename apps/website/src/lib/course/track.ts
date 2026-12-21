// Events for the core study journey. They carry identifiers and coarse
// outcomes only: never what a student typed or chose, a name or an email.
// Client-safe.

import posthog from "posthog-js";

type Common = { /** Course key or ID. */ course?: string };

export type StudyEvents = {
  lesson_opened: Common & { topic: string; view: "full" | "quick" };
  lesson_view_switched: Common & { topic: string; view: "full" | "quick" };
  practice_set_started: Common & { id: string; source: "topic" | "review"; questions: number };
  practice_answer_checked: Common & {
    id: string;
    source: "set" | "lesson" | "review";
    outcome: "right" | "wrong";
    hint: boolean;
    extra: boolean;
  };
  practice_feedback_opened: Common & { id: string; part: "solution" | "explanation" };
  practice_set_completed: Common & { id: string; source: "topic" | "review"; answered: number };
  review_check_opened: Common & { id: string; ideas: number };
  dashboard_suggestion_followed: Common & { suggestion: string };
  dashboard_suggestion_skipped: Common & { suggestion: string };
};

export type StudyEvent = keyof StudyEvents;

/** Fired on the window in development instead of sending anything. */
export const TRACK_EVENT = "ralevel:track";

const sent = new Set<string>();

/**
 * Records one event. An `id` makes it count once, however often a page
 * repeats it, and lets reports drop one repeated after a reload. Local pages never report to the live project: they announce the
 * event on the window, where tests can read it.
 */
export function track<E extends StudyEvent>(event: E, props: StudyEvents[E]) {
  const id = "id" in props ? props.id : undefined;
  if (id) {
    const key = [event, id, "part" in props ? props.part : ""].join();
    if (sent.has(key)) return;
    sent.add(key);
  }
  try {
    if (process.env.NODE_ENV !== "production") {
      window.dispatchEvent(new CustomEvent(TRACK_EVENT, { detail: { event, props } }));
      return;
    }
    posthog.capture(event, props);
  } catch {
    /* Counting must never get in the way of studying. */
  }
}
