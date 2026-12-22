// The beta's numbers, worked out from a record of events. Every number comes
// with the count it is a share of, and nothing is a percentage until someone
// divides it. A scripted clock proves that scheduling works, never that
// students come back, so the `qa` stream is left out unless asked for.
//
// The same record given twice, or in another order, gives the same report:
// each happening is counted once by its event ID. Pure.

import { daysBetween } from "@/lib/study/days";
import type { EventMeta, Recorded, StudyEvent, StudyEvents } from "./track";

/** Doing something, as against arriving somewhere. */
const MEANINGFUL: ReadonlySet<StudyEvent> = new Set<StudyEvent>(["practice_answer_checked", "practice_set_started", "lesson_read_changed"]);

export type Share = { count: number; of: number };

export type Report = {
  /** Events counted, after dropping repeats of the same event ID. */
  events: number;
  /** Events left out because they had no participant code. */
  unattributed: number;
  /**
   * Whether a list of participants' codes was given. Without one, any coded
   * browser with its clock unmoved is counted, a member of staff's included,
   * so nothing in the report is a finding about students.
   */
  participantsNamed: boolean;
  /** Events left out because their code is not on the list of participants. */
  notParticipants: number;
  /** Events left out because they happened after the last day the report covers. */
  afterWindow: number;
  /** Participants: browser profiles with a code, never accounts. */
  people: number;
  guests: number;
  accounts: number;
  /** Visits with something done in them. Opening pages alone is not a study session. */
  sessions: number;
  /** Seconds in use, with time recorded twice by two tabs counted once. */
  activeSeconds: number;
  /** People whose last word on a lesson was "read", of those who opened it. */
  topicCompletion: Share;
  /** People who started a set from the lesson in the same visit they opened it, of those who opened one. */
  notesToPractice: Share;
  /** People who answered a question placed inside a lesson, of the same. */
  inlineChecks: Share;
  /** Sets finished, of sets started. `partial` were finished with a question skipped. */
  practiceCompletion: Share & { partial: number; withWithdrawn: number };
  /** Ideas cleared, of ideas that came due with a new question ready. One for each person and idea. */
  /**
   * `neverDue` are ideas a person got wrong that never showed as due in the record: the person did not
   * open their mistakes again, or the record ends first. They are in neither number, here or in `delayedAccuracy`,
   * so both describe only the people who came back.
   */
  correction: Share & { daysToClear: number[]; noQuestion: number; neverDue: number };
  /**
   * First check of each due idea: right without the hint, of those attempted.
   * `neverTried` were due and never attempted, and `hinted` were right only with the hint.
   */
  delayedAccuracy: Share & { due: number; neverTried: number; hinted: number };
  /**
   * Suggestions followed, of suggestions shown. One for each visit and suggestion.
   * `nothing` counts the visits where the page had nothing to suggest: they are in neither number.
   */
  recommendations: Share & { byKind: Record<string, Share>; nothing: number };
  /** People who did something on a later day than their first, of everyone. */
  returning: Share;
  /** People who did something on days 1 to 7 after their first, of those whose seven days are over. */
  retention7: Share & { onDay7: number; censored: number };
};

type Of<E extends StudyEvent> = Recorded<E>;
const is = <E extends StudyEvent>(event: E) => (e: Recorded): e is Of<E> => e.event === event;
const propsOf = <E extends StudyEvent>(e: Recorded<E>) => e.props as StudyEvents[E];
const share = (count: number, of: number): Share => ({ count, of });
const uniq = <T,>(values: Iterable<T>) => new Set(values);

/** The length covered by these stretches, counting any overlap once. */
/** The dashboard's kind for "nothing to suggest". */
const NOTHING = "none";

function covered(stretches: [number, number][]): number {
  let total = 0;
  let end = -Infinity;
  for (const [from, to] of [...stretches].sort((a, b) => a[0] - b[0])) {
    if (to <= end) continue;
    total += to - Math.max(from, end);
    end = to;
  }
  return total;
}

export function report(
  record: readonly Recorded[],
  {
    stream = "cohort",
    observedThrough,
    participants,
  }: {
    /** `all` is for checking the instruments, never for a finding. */
    stream?: "cohort" | "qa" | "all";
    /**
     * The last local day the record covers. A person whose seven days run past it is censored.
     * Left out, it is the last day anything in the record happened, which censors the most.
     */
    observedThrough?: string;
    /**
     * The profile codes written on the session sheets of real participants. Only these are counted.
     * Left out, every coded browser is, and the report says it is not a finding.
     */
    participants?: readonly string[];
  } = {},
): Report {
  // An ID made from what happened ("this idea came due on this day") is the same for two people, so it is counted once for each.
  const once = [...new Map(record.map((e) => [`${e.meta.cohort ?? e.meta.visit} ${e.meta.id}`, e])).values()].filter(
    (e) => stream === "all" || e.meta.stream === stream,
  );
  const coded = once.filter((e) => e.meta.cohort);
  const listed = participants ? new Set(participants) : null;
  const theirs = listed ? coded.filter((e) => listed.has(e.meta.cohort!)) : coded;
  // The last day is a cut-off, not only a place to stop waiting: nothing after it is counted.
  const events = observedThrough ? theirs.filter((e) => e.meta.day <= observedThrough) : theirs;
  const through = observedThrough ?? events.reduce((last, e) => (e.meta.day > last ? e.meta.day : last), "");
  const who = (e: Recorded) => e.meta.cohort!;
  const people = uniq(events.map(who));
  const classOf = new Map<string, Set<string>>();
  for (const e of events) classOf.set(who(e), (classOf.get(who(e)) ?? new Set()).add(e.meta.who));

  const done = events.filter((e) => MEANINGFUL.has(e.event));
  const sessions = uniq(done.map((e) => e.meta.visit)).size;

  // Active time, by person, so that two tabs open at once are one student.
  const stretches = new Map<string, [number, number][]>();
  for (const e of events.filter(is("active_time"))) {
    const seconds = Math.max(0, propsOf(e).seconds);
    stretches.set(who(e), [...(stretches.get(who(e)) ?? []), [e.meta.at - seconds * 1000, e.meta.at]]);
  }
  const activeSeconds = Math.round([...stretches.values()].reduce((sum, own) => sum + covered(own), 0) / 1000);

  // Reading.
  const opened = events.filter(is("lesson_opened"));
  const readers = uniq(opened.map((e) => `${who(e)} ${propsOf(e).topic}`));
  const lastRead = new Map<string, Of<"lesson_read_changed">>();
  for (const e of events.filter(is("lesson_read_changed")).sort((a, b) => a.meta.at - b.meta.at)) lastRead.set(`${who(e)} ${propsOf(e).topic}`, e);
  const read = [...lastRead].filter(([key, e]) => propsOf(e).read && readers.has(key)).length;

  // From the notes to practice, in the same visit.
  const lessonReaders = uniq(opened.map(who));
  const openedIn = uniq(opened.map((e) => `${who(e)} ${e.meta.visit}`));
  const fromLesson = uniq(
    events
      .filter(is("practice_set_started"))
      .filter((e) => propsOf(e).origin === "lesson" && openedIn.has(`${who(e)} ${e.meta.visit}`))
      .map(who),
  );
  const inline = uniq(
    events
      .filter(is("practice_answer_checked"))
      .filter((e) => propsOf(e).source === "lesson" && lessonReaders.has(who(e)))
      .map(who),
  );

  // Sets.
  const started = uniq(events.filter(is("practice_set_started")).map((e) => propsOf(e).id));
  const completed = events.filter(is("practice_set_completed")).filter((e) => started.has(propsOf(e).id));

  // Checks that came due, and what became of them. One for each person and idea.
  const due = events.filter(is("review_due"));
  const ready = uniq(due.filter((e) => propsOf(e).available).map((e) => `${who(e)} ${propsOf(e).skill}`));
  const everDue = uniq(due.map((e) => `${who(e)} ${propsOf(e).skill}`));
  const cleared = new Map<string, Of<"mistake_cleared">>();
  for (const e of events.filter(is("mistake_cleared")).sort((a, b) => a.meta.at - b.meta.at)) {
    const key = `${who(e)} ${propsOf(e).skill}`;
    if (ready.has(key) && !cleared.has(key)) cleared.set(key, e);
  }
  const firstCheck = new Map<string, Of<"practice_answer_classed">>();
  for (const e of events
    .filter(is("practice_answer_classed"))
    .filter((e) => propsOf(e).kind === "delayed")
    .sort((a, b) => propsOf(a).on.localeCompare(propsOf(b).on) || a.meta.at - b.meta.at)) {
    const key = `${who(e)} ${propsOf(e).skill}`;
    if (ready.has(key) && !firstCheck.has(key)) firstCheck.set(key, e);
  }
  const checks = [...firstCheck.values()].map(propsOf);
  // Ideas someone got wrong that the record never shows coming due. A check is only recorded as due
  // when its owner opens their mistakes, so people who never came back are otherwise invisible.
  const missed = uniq(
    events
      .filter(is("practice_answer_checked"))
      .filter((e) => propsOf(e).outcome === "wrong" && propsOf(e).skill)
      .map((e) => `${who(e)} ${propsOf(e).skill}`),
  );
  const neverDue = [...missed].filter((key) => !everDue.has(key)).length;

  // Suggestions.
  // "You're up to date" is the page saying it has nothing to suggest. It is not a suggestion.
  const allShown = events.filter(is("dashboard_suggestion_shown"));
  const shown = allShown.filter((e) => propsOf(e).suggestion !== NOTHING);
  const nothing = uniq(allShown.filter((e) => propsOf(e).suggestion === NOTHING).map((e) => e.meta.visit)).size;
  const shownIn = uniq(shown.map((e) => `${e.meta.visit} ${propsOf(e).suggestion}`));
  const followed = uniq(
    events
      .filter(is("dashboard_suggestion_followed"))
      .map((e) => `${e.meta.visit} ${propsOf(e).suggestion}`)
      .filter((key) => shownIn.has(key)),
  );
  const byKind: Record<string, Share> = {};
  for (const key of shownIn) {
    const kind = key.split(" ")[1];
    byKind[kind] = share((byKind[kind]?.count ?? 0) + (followed.has(key) ? 1 : 0), (byKind[kind]?.of ?? 0) + 1);
  }

  // Coming back. A person's days are the local days on which they did something.
  const days = new Map<string, Set<string>>();
  for (const e of done) days.set(who(e), (days.get(who(e)) ?? new Set()).add(e.meta.day));
  let returned = 0;
  let observed = 0;
  let retained = 0;
  let onDay7 = 0;
  let censored = 0;
  for (const own of days.values()) {
    const [first, ...later] = [...own].sort();
    const gaps = later.map((day) => daysBetween(first, day));
    if (gaps.length) returned++;
    if (daysBetween(first, through) < 7) {
      censored++;
      continue;
    }
    observed++;
    if (gaps.some((gap) => gap >= 1 && gap <= 7)) retained++;
    if (gaps.includes(7)) onDay7++;
  }

  return {
    events: events.length,
    unattributed: once.length - coded.length,
    participantsNamed: !!listed,
    notParticipants: coded.length - theirs.length,
    afterWindow: theirs.length - events.length,
    people: people.size,
    guests: [...classOf.values()].filter((kinds) => kinds.has("guest")).length,
    accounts: [...classOf.values()].filter((kinds) => kinds.has("account")).length,
    sessions,
    activeSeconds,
    topicCompletion: share(read, readers.size),
    notesToPractice: share(fromLesson.size, lessonReaders.size),
    inlineChecks: share(inline.size, lessonReaders.size),
    practiceCompletion: {
      ...share(completed.length, started.size),
      partial: completed.filter((e) => (propsOf(e).skipped ?? 0) > 0).length,
      withWithdrawn: completed.filter((e) => (propsOf(e).withdrawn ?? 0) > 0).length,
    },
    correction: {
      ...share(cleared.size, ready.size),
      daysToClear: [...cleared.values()].map((e) => propsOf(e).days).sort((a, b) => a - b),
      noQuestion: [...everDue].filter((key) => !ready.has(key)).length,
      neverDue,
    },
    delayedAccuracy: {
      ...share(checks.filter((c) => c.outcome === "right" && !c.hint).length, checks.length),
      due: ready.size,
      neverTried: ready.size - checks.length,
      hinted: checks.filter((c) => c.outcome === "right" && c.hint).length,
    },
    recommendations: { ...share(followed.size, shownIn.size), byKind, nothing },
    returning: share(returned, days.size),
    retention7: { ...share(retained, observed), onDay7, censored },
  };
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function wellFormed(e: unknown): e is Recorded {
  if (!e || typeof e !== "object") return false;
  const { event, props, meta } = e as { event?: unknown; props?: unknown; meta?: Partial<EventMeta> | null };
  return (
    typeof event === "string" &&
    !!props &&
    typeof props === "object" &&
    !!meta &&
    typeof meta.id === "string" &&
    typeof meta.visit === "string" &&
    typeof meta.day === "string" &&
    DAY_PATTERN.test(meta.day) &&
    typeof meta.at === "number" &&
    (meta.stream === "cohort" || meta.stream === "qa") &&
    (meta.who === "guest" || meta.who === "account")
  );
}

/**
 * The events in session records downloaded from the rehearsal check page, one
 * text for each file. A file that isn't a record, and an entry that isn't an
 * event, are counted and left out: nothing is guessed.
 */
export function readRecords(texts: readonly string[]): { events: Recorded[]; unreadable: number; rejected: number } {
  const events: Recorded[] = [];
  let unreadable = 0;
  let rejected = 0;
  for (const text of texts) {
    let list: unknown;
    try {
      const value: unknown = JSON.parse(text);
      list = Array.isArray(value) ? value : (value as { events?: unknown } | null)?.events;
    } catch {
      list = undefined;
    }
    if (!Array.isArray(list)) {
      unreadable++;
      continue;
    }
    for (const entry of list) {
      if (wellFormed(entry)) events.push(entry);
      else rejected++;
    }
  }
  return { events, unreadable, rejected };
}

/** The report in words, each figure with what it is out of. Nothing is rounded into a percentage. */
export function inWords(r: Report): string[] {
  const of = ({ count, of }: Share) => `${count} of ${of}`;
  const kinds = Object.entries(r.recommendations.byKind).map(([kind, share]) => `${kind} ${of(share)}`);
  const left = [
    r.notParticipants && `${r.notParticipants} from codes not on the list of participants`,
    r.afterWindow && `${r.afterWindow} after the last day covered`,
  ].filter(Boolean);
  return [
    ...(r.participantsNamed
      ? []
      : ["No list of participants’ codes was given, so every coded browser with its clock unmoved is counted, staff’s included. Nothing below is a finding about students."]),
    ...(left.length ? [`Left out: ${left.join(", ")}.`] : []),
    `People: ${r.people} (${r.guests} without an account, ${r.accounts} signed in). Visits with something done: ${r.sessions}. Events: ${r.events}${r.unattributed ? `, and ${r.unattributed} more with no participant code, counted nowhere` : ""}.`,
    `Time in use: ${r.activeSeconds} seconds in all, on lesson and question pages only.`,
    `Lesson marked read: ${of(r.topicCompletion)} who opened it.`,
    `Went from the lesson to a set in the same visit: ${of(r.notesToPractice)} who opened it.`,
    `Answered a question inside the lesson: ${of(r.inlineChecks)} who opened it.`,
    `Sets finished: ${of(r.practiceCompletion)} started (${r.practiceCompletion.partial} with a question skipped, ${r.practiceCompletion.withWithdrawn} with a question withdrawn).`,
    `Ideas cleared: ${of(r.correction)} that came due with a new question ready${r.correction.daysToClear.length ? ` (days each took: ${r.correction.daysToClear.join(", ")})` : ""}. Came due with no new question: ${r.correction.noQuestion}.${r.correction.neverDue ? ` Got wrong and never shown as due, because the person did not open their mistakes again or the record ends first: ${r.correction.neverDue}. These are in neither number, and in neither number of the next line.` : ""}`,
    `First check of a due idea right without the hint: ${of(r.delayedAccuracy)} attempted (${r.delayedAccuracy.due} came due, ${r.delayedAccuracy.neverTried} never tried, ${r.delayedAccuracy.hinted} right only with the hint).`,
    `Dashboard suggestions followed: ${of(r.recommendations)} shown${kinds.length ? ` (${kinds.join("; ")})` : ""}. Visits with nothing to suggest: ${r.recommendations.nothing}.`,
    `Came back on a later day: ${of(r.returning)}.`,
    `Came back within seven days: ${of(r.retention7)} whose seven days are over (${r.retention7.onDay7} on day seven itself; ${r.retention7.censored} not counted because their seven days are not over).`,
  ];
}
