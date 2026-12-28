// Events for the core study journey. They carry identifiers and coarse
// outcomes only: never what a student typed or chose, a label, a name, an
// email or an address that says who they are.
//
// Where an event goes:
// - A production build reports to the analytics provider exactly what it did
//   before Phase 7.5.6: the events and fields in LIVE, and nothing else.
// - Every other build reports nowhere. The event is announced on the window
//   and kept in memory, where tests read it. A rehearsal build also keeps it
//   in this browser's own storage, so that an observer can download it with
//   the participant's agreement. It is never sent.
//
// Client-safe.

import analytics from "@/lib/analytics/browser";

type Common = { /** Course key or ID. */ course?: string };

/** How the server classed an answer. See lib/course/practice/follow-up. */
type Kind = "first" | "retry" | "repeat" | "delayed";

export type StudyEvents = {
  lesson_opened: Common & { topic: string; view: "full" | "quick" };
  lesson_view_switched: Common & { topic: string; view: "full" | "quick" };
  /** A student marked a lesson read, or took the mark off. Says nothing about what they can do. */
  lesson_read_changed: Common & { topic: string; read: boolean };
  /** One page of a lesson ticked off, or the tick taken off. */
  lesson_page_changed: Common & { topic: string; page: string; done: boolean };
  practice_set_started: Common & {
    id: string;
    source: "topic" | "review";
    questions: number;
    /** Where the set was started from. */
    origin?: "lesson" | "setup" | "results" | "notebook" | "dashboard" | "home" | "other";
    topic?: string;
    /** A check before it is due, or questions answered before. Neither is a due check. */
    early?: boolean;
    repeats?: boolean;
  };
  practice_answer_checked: Common & {
    id: string;
    source: "set" | "lesson" | "review";
    outcome: "right" | "wrong";
    hint: boolean;
    extra: boolean;
    /** The set or lesson check it belongs to. Joins it to the set's own events. */
    set?: string;
    /** The idea, such as "signed-area". Never the question or the answer. */
    skill?: string;
    topic?: string;
    /** Whether the student had never met the question. */
    fresh?: boolean;
  };
  practice_feedback_opened: Common & { id: string; part: "solution" | "explanation" };
  practice_set_completed: Common & {
    id: string;
    source: "topic" | "review";
    answered: number;
    questions?: number;
    skipped?: number;
    withdrawn?: number;
  };
  review_check_opened: Common & { id: string; ideas: number };
  /** An idea has a new question ready today. Whether the student takes it is another event. */
  review_due: Common & { id: string; skill: string; due: string; available: boolean };
  /**
   * How the server classed one answer on an idea the student has missed, read
   * from the notebook. `delayed` is a new question once the check was due.
   */
  practice_answer_classed: Common & { id: string; skill: string; kind: Kind; outcome: "right" | "wrong"; hint: boolean; on: string };
  /** The follow-up for an idea closed. Only a new question, right without the hint, on a later day does this. */
  mistake_cleared: Common & { id: string; skill: string; missed: string; cleared: string; days: number };
  dashboard_suggestion_shown: Common & { id: string; suggestion: string };
  dashboard_suggestion_followed: Common & { suggestion: string };
  dashboard_suggestion_skipped: Common & { suggestion: string };
  /** Seconds a visible, focused page was in use. See lib/study/active-time. */
  active_time: Common & { id: string; place: "lesson" | "practice"; seconds: number; topic?: string };
};

export type StudyEvent = keyof StudyEvents;

/** What every recorded event carries besides its own fields. */
export type EventMeta = {
  /** The same for the same happening, after a reload or in another tab, so it is counted once. */
  id: string;
  /** One sitting in one tab. A new one starts after half an hour away. */
  visit: string;
  /** This browser profile's random code, when a rehearsal gave it one. Never an account. */
  cohort?: string;
  /** `qa` for staff trying things, or with the test clock on. `cohort` for a participant. */
  stream: "qa" | "cohort";
  who: "guest" | "account";
  /** The student's own calendar day. */
  day: string;
  at: number;
};

export type Recorded<E extends StudyEvent = StudyEvent> = { event: E; props: StudyEvents[E]; meta: EventMeta };

/** Fired on the window outside production instead of sending anything. */
export const TRACK_EVENT = "ralevel:track";
/** A rehearsal's own record, in this browser only. */
export const JOURNAL_KEY = "ralevel.rehearsalEvents";
const VISIT_KEY = "ralevel.visit";
const PROFILE_KEY = "ralevel.rehearsalProfile";
const CLOCK_COOKIE = "ralevel_test_days";
const VISIT_GAP = 30 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
/** Far more than one sitting makes. The oldest go first. */
const MAX_KEPT = 4000;

/**
 * What production reported before this contract, field for field. Nothing else
 * reaches the provider until the owner decides it should.
 */
const LIVE: { [E in StudyEvent]?: readonly (keyof StudyEvents[E])[] } = {
  lesson_opened: ["course", "topic", "view"],
  lesson_view_switched: ["course", "topic", "view"],
  practice_set_started: ["course", "id", "source", "questions"],
  practice_answer_checked: ["course", "id", "source", "outcome", "hint", "extra"],
  practice_feedback_opened: ["course", "id", "part"],
  practice_set_completed: ["course", "id", "source", "answered"],
  review_check_opened: ["course", "id", "ideas"],
  dashboard_suggestion_followed: ["course", "suggestion"],
  dashboard_suggestion_skipped: ["course", "suggestion"],
};

/** Events whose `id` names something within one visit, such as "this suggestion was on screen". */
const PER_VISIT: ReadonlySet<StudyEvent> = new Set<StudyEvent>(["dashboard_suggestion_shown", "active_time"]);

const sent = new Set<string>();
let kept: Recorded[] = [];
let who: EventMeta["who"] = "guest";

/** Told by the page whether anyone is signed in. Only the class is kept, never who. */
export function setTrackWho(next: EventMeta["who"]) {
  who = next;
}

/** Everything recorded since this page opened, oldest first. For tests. */
export const recorded = (): readonly Recorded[] => kept;

/** A small number for a string. Enough to tell two things apart, and not to read one back. */
export function shortHash(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return (h % 1_000_000).toString(36);
}

const random = () => {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
};

let fallback: { id: string; n: number } | undefined;

/** The visit this tab is in now, if it has one that hasn't lapsed. Reads only. */
function currentVisit(now: number): string | null {
  try {
    const held = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? "null") as { id?: unknown; at?: unknown } | null;
    return typeof held?.id === "string" && typeof held.at === "number" && now - held.at < VISIT_GAP ? held.id : (null as string | null);
  } catch {
    return fallback?.id ?? null;
  }
}

/** A code for a long string that two different strings will not share in practice. Not readable back. */
function longHash(text: string) {
  let a = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${a.toString(36)}${shortHash(text)}`;
}

/** One part of an event ID. Anything too long to be an identifier goes in only as a code of itself. */
const part = (value: unknown) => (typeof value === "string" && value.length > MAX_FIELD ? `~${longHash(value)}` : value);

/**
 * This tab's visit and the next number in it, made here and kept only in the
 * tab. The number goes on across reloads, so two different happenings never
 * share an ID.
 */
function visit(now: number): { id: string; n: number } {
  try {
    const held = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? "null") as { id?: unknown; at?: unknown; n?: unknown } | null;
    const same = typeof held?.id === "string" && typeof held.at === "number" && now - held.at < VISIT_GAP;
    const id = same ? (held!.id as string) : random();
    const n = same && Number.isInteger(held!.n) ? (held!.n as number) + 1 : 1;
    sessionStorage.setItem(VISIT_KEY, JSON.stringify({ id, at: now, n }));
    return { id, n };
  } catch {
    fallback = { id: fallback?.id ?? random(), n: (fallback?.n ?? 0) + 1 };
    return fallback;
  }
}

function testDays(): number {
  try {
    const found = document.cookie.split("; ").find((c) => c.startsWith(`${CLOCK_COOKIE}=`));
    const days = Number(found?.split("=")[1]);
    return Number.isInteger(days) && days > 0 && days <= 60 ? days : 0;
  } catch {
    return 0;
  }
}

function cohort(): string | undefined {
  try {
    const code = localStorage.getItem(PROFILE_KEY);
    return code && /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code) ? code : undefined;
  } catch {
    return undefined;
  }
}

function localDay(at: number): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function readJournal(): Recorded[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(JOURNAL_KEY) ?? "[]");
    return Array.isArray(value) ? (value as Recorded[]).filter((e) => e && typeof e.event === "string" && typeof e.meta?.id === "string") : [];
  } catch {
    return [];
  }
}

/** One entry for each event ID, so a reload or a second tab adds nothing. */
function journal(entry: Recorded) {
  try {
    const all = readJournal();
    if (all.some((e) => e.meta.id === entry.meta.id)) return;
    localStorage.setItem(JOURNAL_KEY, JSON.stringify([...all, entry].slice(-MAX_KEPT)));
  } catch {
    /* A full or blocked store loses the record, never the student's work. */
  }
}

/**
 * Records one event. An `id` makes it count once, however often a page
 * repeats it, and gives it the same event ID after a reload or in another tab.
 * Counting must never get in the way of studying, so nothing here throws.
 */
/** No field may be long enough to hold a sentence, an address or a name. */
export const MAX_FIELD = 40;

/** A string too long to be an identifier is kept only as a short code of itself. */
function brief<P extends object>(props: P): P {
  const out: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(props)) out[field] = typeof value === "string" && value.length > MAX_FIELD ? `~${shortHash(value)}` : value;
  return out as P;
}

export function track<E extends StudyEvent>(event: E, props: StudyEvents[E]) {
  const own = "id" in props ? props.id : undefined;
  // The course is part of what happened: the same idea can come due in two courses.
  const key = own ? [event, part(props.course), part(own), "part" in props ? props.part : ""].filter(Boolean).join(":") : undefined;
  // "Shown in this visit" is once for each visit. Without the visit, a suggestion shown again
  // after half an hour away in the same tab was dropped. Production reports none of these events.
  const perVisit = PER_VISIT.has(event);
  const scoped = !!key && perVisit && process.env.NODE_ENV !== "production";
  const visiting = scoped ? currentVisit(Date.now()) : null;
  // With no visit under way, a new one is about to begin, and nothing has been shown in it yet.
  const seen = scoped ? (visiting ? `${key}@${visiting}` : undefined) : key;
  if (seen) {
    if (sent.has(seen)) return;
    sent.add(seen);
  }
  try {
    if (process.env.NODE_ENV === "production") {
      const fields = LIVE[event] as readonly string[] | undefined;
      if (!fields) return;
      const all = props as Record<string, unknown>;
      analytics.capture(event, Object.fromEntries(fields.filter((f) => f in all).map((f) => [f, all[f]])));
      return;
    }
    const days = testDays();
    const at = Date.now() + days * DAY;
    const tab = visit(Date.now());
    const code = cohort();
    // Opening the same lesson again in one visit, by a reload or the Back button, is one opening.
    const opened = event === "lesson_opened" ? (props as StudyEvents["lesson_opened"]) : undefined;
    const id = !key
      ? opened
        ? `${event}:${tab.id}:${part(opened.topic)}:${opened.view}`
        : `${event}:${tab.id}:${tab.n}`
      : PER_VISIT.has(event)
        ? `${event}:${tab.id}:${[part(props.course), part(own)].filter(Boolean).join(":")}`
        : key;
    const meta: EventMeta = {
      id,
      visit: tab.id,
      ...(code && { cohort: code }),
      stream: code && !days ? "cohort" : "qa",
      who,
      day: localDay(at),
      at,
    };
    // A visit that began with this event was "new" a moment ago. Remember it under its own name too.
    if (key && perVisit) sent.add(`${key}@${tab.id}`);
    const entry = { event, props: brief(props), meta } as Recorded;
    kept = [...kept, entry].slice(-MAX_KEPT);
    if (process.env.NEXT_PUBLIC_PILOT_REHEARSAL) journal(entry);
    window.dispatchEvent(new CustomEvent(TRACK_EVENT, { detail: entry }));
  } catch {
    /* Counting must never get in the way of studying. */
  }
}
