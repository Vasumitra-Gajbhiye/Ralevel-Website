// Phase 7.5.6, audit A08: the beta's numbers from a made-up cohort. Nobody in
// it is real. It has a student who clears one idea and never tries another, one
// who needs the hint first, one who never comes back, one whose seven days
// aren't over, and a tester with the clock moved on.
import { describe, expect, it } from "vitest";
import { inWords, readRecords, report } from "../metrics";
import type { EventMeta, Recorded, StudyEvent, StudyEvents } from "../track";

const COURSE = "cambridge/physics/9702/2025-2027";
const HOUR = 3_600_000;
let n = 0;

type Person = { cohort: string; who: EventMeta["who"]; stream?: EventMeta["stream"] };
const P1: Person = { cohort: "AAAA-2222", who: "guest" };
const P2: Person = { cohort: "BBBB-2222", who: "guest" };
const P3: Person = { cohort: "CCCC-2222", who: "guest" };
const P4: Person = { cohort: "DDDD-2222", who: "account" };
const QA: Person = { cohort: "QAQA-2222", who: "guest", stream: "qa" };

/** One event. `id` is the event's own when it has one, as the site makes it. */
function ev<E extends StudyEvent>(
  person: Person,
  day: string,
  visit: string,
  event: E,
  props: StudyEvents[E],
  { at, perVisit = false }: { at?: number; perVisit?: boolean } = {},
): Recorded {
  const own = "id" in props ? (props.id as string) : undefined;
  const time = at ?? Date.parse(`${day}T10:00:00Z`) + ++n * 1000;
  return {
    event,
    props,
    meta: {
      id: own ? (perVisit ? `${event}:${visit}:${own}` : `${event}:${COURSE}:${own}`) : `${event}:${visit}:${n}`,
      visit,
      cohort: person.cohort,
      stream: person.stream ?? "cohort",
      who: person.who,
      day,
      at: time,
    },
  } as Recorded;
}
const answer = (id: string, source: "set" | "lesson" | "review" = "set"): StudyEvents["practice_answer_checked"] => ({ course: COURSE, id, source, outcome: "wrong", hint: false, extra: false });
const started = (id: string, origin: StudyEvents["practice_set_started"]["origin"], source: "topic" | "review" = "topic"): StudyEvents["practice_set_started"] => ({ course: COURSE, id, source, questions: 2, origin });
const done = (id: string, extra: Partial<StudyEvents["practice_set_completed"]> = {}): StudyEvents["practice_set_completed"] => ({ course: COURSE, id, source: "topic", answered: 2, questions: 2, skipped: 0, withdrawn: 0, ...extra });
const due = (skill: string, day: string, available = true): StudyEvents["review_due"] => ({ course: COURSE, id: `${skill}:${day}`, skill, due: day, available });
const classed = (skill: string, day: string, outcome: "right" | "wrong", hint = false): StudyEvents["practice_answer_classed"] => ({ course: COURSE, id: `${day}:delayed:${skill}`, skill, kind: "delayed", outcome, hint, on: day });
const cleared = (skill: string, missed: string, day: string, days: number): StudyEvents["mistake_cleared"] => ({ course: COURSE, id: `${skill}:${day}`, skill, missed, cleared: day, days });
const opened: StudyEvents["lesson_opened"] = { course: COURSE, topic: "2.1", view: "full" };
const read = (on: boolean): StudyEvents["lesson_read_changed"] => ({ course: COURSE, topic: "2.1", read: on });
const shown = (suggestion: string): StudyEvents["dashboard_suggestion_shown"] => ({ id: `${suggestion}-1a`, suggestion });

const D0 = "2026-12-01";
const D1 = "2026-12-02";
const D2 = "2026-12-03";
const D7 = "2026-12-08";
const T = Date.parse(`${D0}T10:00:00Z`);

const cohort: Recorded[] = [
  // P1 reads, practises from the lesson, clears one idea the next day, never tries the other, and is back a week on.
  ev(P1, D0, "a1", "lesson_opened", opened),
  ev(P1, D0, "a1", "practice_answer_checked", answer("a-inline", "lesson")),
  ev(P1, D0, "a1", "practice_set_started", started("set-a1", "lesson")),
  ev(P1, D0, "a1", "practice_answer_checked", answer("a-1")),
  ev(P1, D0, "a1", "practice_answer_checked", answer("a-2")),
  ev(P1, D0, "a1", "practice_set_completed", done("set-a1")),
  ev(P1, D0, "a1", "lesson_read_changed", read(true)),
  ev(P1, D0, "a1", "dashboard_suggestion_shown", shown("mistakes"), { perVisit: true }),
  ev(P1, D0, "a1", "dashboard_suggestion_followed", { suggestion: "mistakes" }),
  ev(P1, D0, "a1", "dashboard_suggestion_shown", shown("lesson"), { perVisit: true }),
  // Two tabs open at once: 10:00:00 to 10:01:00, and 10:00:30 to 10:01:30. Ninety seconds, not two minutes.
  ev(P1, D0, "a1", "active_time", { id: "lesson-1", place: "lesson", seconds: 60 }, { at: T + 60_000, perVisit: true }),
  ev(P1, D0, "a1-other-tab", "active_time", { id: "lesson-1", place: "lesson", seconds: 60 }, { at: T + 90_000, perVisit: true }),
  ev(P1, D1, "a2", "review_due", due("area", D1)),
  ev(P1, D1, "a2", "review_due", due("units", D1)),
  ev(P1, D1, "a2", "practice_set_started", started("set-a2", "home", "review")),
  ev(P1, D1, "a2", "practice_answer_checked", answer("a-3", "review")),
  ev(P1, D1, "a2", "practice_answer_classed", classed("area", D1, "right")),
  ev(P1, D1, "a2", "mistake_cleared", cleared("area", D0, D1, 1)),
  ev(P1, D1, "a2", "practice_set_completed", done("set-a2", { source: "review", answered: 1, questions: 1 })),
  ev(P1, D7, "a3", "practice_answer_checked", answer("a-4")),

  // P2 marks the lesson read and takes it back, skips a question, needs the hint on the first check and clears on the second.
  ev(P2, D0, "b1", "lesson_opened", opened),
  ev(P2, D0, "b1", "lesson_read_changed", read(true)),
  ev(P2, D0, "b1", "lesson_read_changed", read(false)),
  ev(P2, D0, "b1", "practice_set_started", started("set-b1", "setup")),
  ev(P2, D0, "b1", "practice_answer_checked", answer("b-1")),
  ev(P2, D0, "b1", "practice_set_completed", done("set-b1", { answered: 1, skipped: 1 })),
  ev(P2, D0, "b1", "dashboard_suggestion_shown", shown("mistakes"), { perVisit: true }),
  ev(P2, D0, "b1", "active_time", { id: "practice-1", place: "practice", seconds: 30 }, { at: T + 5 * HOUR, perVisit: true }),
  ev(P2, D1, "b2", "review_due", due("tangent", D1)),
  ev(P2, D1, "b2", "practice_answer_checked", answer("b-2", "review")),
  ev(P2, D1, "b2", "practice_answer_classed", classed("tangent", D1, "right", true)),
  ev(P2, D2, "b3", "review_due", due("tangent", D2)),
  ev(P2, D2, "b3", "practice_answer_checked", answer("b-3", "review")),
  ev(P2, D2, "b3", "practice_answer_classed", classed("tangent", D2, "right")),
  ev(P2, D2, "b3", "mistake_cleared", cleared("tangent", D0, D2, 2)),

  // P3 starts a set from the lesson, leaves it, and never comes back. A follow with nothing shown is not a use of a suggestion.
  ev(P3, D0, "c1", "lesson_opened", opened),
  ev(P3, D0, "c1", "practice_set_started", started("set-c1", "lesson")),
  ev(P3, D0, "c1", "practice_answer_checked", answer("c-1")),
  ev(P3, D0, "c1", "dashboard_suggestion_followed", { suggestion: "cards" }),

  // P4 starts late, so their seven days aren't over. Their idea came due with no new question to give.
  ev(P4, "2026-12-05", "d1", "practice_set_started", started("set-d1", "dashboard")),
  ev(P4, "2026-12-05", "d1", "practice_answer_checked", answer("d-1")),
  ev(P4, "2026-12-05", "d1", "practice_set_completed", done("set-d1", { withdrawn: 1 })),
  ev(P4, "2026-12-06", "d2", "review_due", due("gradient", "2026-12-06", false)),
  ev(P4, "2026-12-06", "d2", "lesson_read_changed", read(true)),

  // A tester with the clock moved on. Never part of a finding.
  ev(QA, D0, "q1", "lesson_opened", opened),
  ev(QA, D0, "q1", "practice_set_started", started("set-q1", "lesson")),
  ev(QA, D1, "q1", "review_due", due("area", D1)),
  ev(QA, D1, "q1", "practice_answer_classed", classed("area", D1, "right")),
  ev(QA, D1, "q1", "mistake_cleared", cleared("area", D0, D1, 1)),
  ev(QA, D7, "q1", "practice_answer_checked", answer("q-1")),
];

/** The codes written on the four participants' session sheets. The tester's is not among them. */
const CODES = [P1, P2, P3, P4].map((p) => p.cohort);
const OPTIONS = { observedThrough: "2026-12-09", participants: CODES };
const shuffled = <T,>(list: readonly T[], seed: number) => {
  const out = [...list];
  let a = seed;
  for (let i = out.length - 1; i > 0; i--) {
    a = (a * 1103515245 + 12345) >>> 0;
    const j = a % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

describe("the report from a made-up cohort", () => {
  const r = report(cohort, OPTIONS);

  it("counts people by their browser's code, and guests apart from accounts", () => {
    expect(r).toMatchObject({ people: 4, guests: 3, accounts: 1, unattributed: 0 });
  });

  it("counts a study session only when something was done in the visit", () => {
    // Nine visits with an answer, a set or a read mark. The second tab that only counted time isn't one.
    expect(r.sessions).toBe(9);
  });

  it("counts time in two tabs at once as one stretch", () => {
    expect(r.activeSeconds).toBe(90 + 30);
  });

  it("counts a lesson as read by the last thing its reader said", () => {
    // P1 read it. P2 took the mark back. P4 marked it without opening it here, so is no reader.
    expect(r.topicCompletion).toEqual({ count: 1, of: 3 });
  });

  it("counts going from the notes to practice in the same visit, and questions inside the lesson apart", () => {
    expect(r.notesToPractice).toEqual({ count: 2, of: 3 });
    expect(r.inlineChecks).toEqual({ count: 1, of: 3 });
  });

  it("counts sets finished out of sets started, and says which were partial", () => {
    expect(r.practiceCompletion).toEqual({ count: 4, of: 5, partial: 1, withWithdrawn: 1 });
  });

  it("counts an idea cleared once for each person, out of ideas that came due with a question ready", () => {
    expect(r.correction).toEqual({ count: 2, of: 3, daysToClear: [1, 2], noQuestion: 1, neverDue: 0 });
  });

  it("judges delayed accuracy by the first check of each idea, and counts the ones never tried", () => {
    // P1 on areas: right. P2 on tangents: right only with the hint the first time. P1 on units: never tried.
    expect(r.delayedAccuracy).toEqual({ count: 1, of: 2, due: 3, neverTried: 1, hinted: 1 });
  });

  it("counts a suggestion used only if it was shown in that visit", () => {
    expect(r.recommendations).toEqual({ count: 1, of: 3, byKind: { mistakes: { count: 1, of: 2 }, lesson: { count: 0, of: 1 } }, nothing: 0 });
  });

  it("does not call “You’re up to date” a suggestion, and says how often the page had nothing to suggest", () => {
    // Found by running the record of a real browser through this: the page with nothing to offer had been counted as a suggestion ignored.
    const more = [
      ...cohort,
      ev(P1, D2, "v-none", "dashboard_suggestion_shown", shown("none"), { perVisit: true }),
      ev(P3, D0, "v-none-2", "dashboard_suggestion_shown", shown("none"), { perVisit: true }),
      ev(P3, D0, "v-none-2", "dashboard_suggestion_followed", { suggestion: "none" }),
    ];
    expect(report(more, OPTIONS).recommendations).toEqual({ ...r.recommendations, nothing: 2 });
  });

  it("left without a last day, takes the last day anything happened, which censors the most", () => {
    const last = cohort.filter((e) => e.meta.stream === "cohort").reduce((day, e) => (e.meta.day > day ? e.meta.day : day), "");
    expect(report(cohort)).toEqual(report(cohort, { observedThrough: last }));
    const oneDay = cohort.filter((e) => e.meta.cohort === P3.cohort);
    expect(report(oneDay).retention7).toEqual({ count: 0, of: 0, onDay7: 0, censored: 1 });
  });

  it("counts coming back, and leaves out of the seven-day figure anyone whose seven days aren't over", () => {
    expect(r.returning).toEqual({ count: 3, of: 4 });
    expect(r.retention7).toEqual({ count: 2, of: 3, onDay7: 1, censored: 1 });
  });

  it("is the same when the whole record is given twice, or in any order", () => {
    expect(report([...cohort, ...cohort], OPTIONS)).toEqual(r);
    expect(report([...cohort, ...cohort, ...cohort.slice(0, 20)], OPTIONS)).toEqual(r);
    for (const seed of [1, 2, 3, 4, 5]) expect(report(shuffled([...cohort, ...cohort], seed), OPTIONS), `seed ${seed}`).toEqual(r);
  });

  it("does not count two people as one because the same idea came due for both on the same day", () => {
    const both = [ev(P1, D1, "x1", "review_due", due("same", D1)), ev(P2, D1, "x2", "review_due", due("same", D1))];
    expect(both[0].meta.id).toBe(both[1].meta.id);
    expect(report(both, OPTIONS).correction.of).toBe(2);
  });

  it("leaves the tester's stream out, and can show it on its own", () => {
    expect(r.people).toBe(4);
    // The list of participants is for real sessions. The tester is on no list.
    const through = { observedThrough: OPTIONS.observedThrough };
    const qa = report(cohort, { ...through, stream: "qa" });
    expect(qa).toMatchObject({ people: 1, correction: { count: 1, of: 1 }, returning: { count: 1, of: 1 } });
    expect(report(cohort, { ...through, stream: "all" }).people).toBe(5);
    expect(report(cohort, { ...OPTIONS, stream: "qa" })).toMatchObject({ people: 0, notParticipants: 6 });
  });

  it("censors everyone when the record ends too soon to say", () => {
    expect(report(cohort, { observedThrough: "2026-12-07" }).retention7).toEqual({ count: 0, of: 0, onDay7: 0, censored: 4 });
  });

  it("says how many events had no participant code, and counts none of them", () => {
    const loose = cohort.slice(0, 5).map((e) => ({ ...e, meta: { ...e.meta, cohort: undefined, id: `${e.meta.id}-loose` } }) as Recorded);
    const with_ = report([...cohort, ...loose], OPTIONS);
    expect(with_.unattributed).toBe(5);
    expect({ ...with_, unattributed: 0 }).toEqual(r);
  });

  it("gives counts for an empty record, and no division by nothing", () => {
    const none = report([], OPTIONS);
    expect(none).toMatchObject({ people: 0, sessions: 0, activeSeconds: 0, topicCompletion: { count: 0, of: 0 }, retention7: { count: 0, of: 0, censored: 0 } });
    expect(JSON.stringify(none)).not.toMatch(/NaN|null|Infinity/);
  });
});

describe("reading downloaded session records", () => {
  const file = (events: unknown) => JSON.stringify({ profile: "AAAA-2222", exported: "2026-12-09T10:00:00.000Z", events });

  it("reads the events of every file, in the form the check page downloads", () => {
    const mine = cohort.filter((e) => e.meta.cohort === P1.cohort);
    const theirs = cohort.filter((e) => e.meta.cohort !== P1.cohort);
    const { events, unreadable, rejected } = readRecords([file(mine), file(theirs)]);
    expect({ unreadable, rejected }).toEqual({ unreadable: 0, rejected: 0 });
    expect(report(events, OPTIONS)).toEqual(report(cohort, OPTIONS));
  });

  it("counts the same file given twice once", () => {
    const { events } = readRecords([file(cohort), file(cohort)]);
    expect(events).toHaveLength(cohort.length * 2);
    expect(report(events, OPTIONS)).toEqual(report(cohort, OPTIONS));
  });

  it("leaves out a file that is not a record and an entry that is not an event, and says how many", () => {
    const good = cohort[0];
    const { events, unreadable, rejected } = readRecords([
      "not json at all",
      JSON.stringify({ something: "else" }),
      file([good, null, "text", { event: "x" }, { ...good, meta: { ...good.meta, day: "tomorrow" } }, { ...good, meta: { ...good.meta, stream: "live" } }, { ...good, props: null }]),
    ]);
    expect(events).toEqual([good]);
    expect({ unreadable, rejected }).toEqual({ unreadable: 2, rejected: 6 });
  });

  it("reads nothing from no files", () => {
    expect(readRecords([])).toEqual({ events: [], unreadable: 0, rejected: 0 });
  });
});

describe("the report in words", () => {
  const lines = inWords(report(cohort, OPTIONS));

  it("gives every figure with what it is out of, and no percentage", () => {
    expect(lines).toHaveLength(11);
    expect(inWords(report(cohort, { observedThrough: "2026-12-09" }))).toHaveLength(12);
    expect(lines.join("\n")).not.toMatch(/%/);
    for (const line of lines.slice(2)) expect(line).toMatch(/\d+ of \d+/);
  });

  it("says who was left out of the seven-day figure, and ideas with no new question", () => {
    const text = lines.join("\n");
    expect(text).toContain("not counted because their seven days are not over");
    expect(text).toContain("Came due with no new question: 1.");
    expect(text).toContain("Ideas cleared: 2 of 3");
  });

  it("says when events had no participant code", () => {
    const loose = cohort.slice(0, 5).map((e) => ({ ...e, meta: { ...e.meta, cohort: undefined, id: `${e.meta.id}-loose` } }) as Recorded);
    expect(inWords(report([...cohort, ...loose], OPTIONS))[0]).toContain("5 more with no participant code, counted nowhere");
  });
});

// From the independent audit of Phase 7.5 (A08). Each of these failed before the correction.
describe("who and what the report counts", () => {
  /** A member of staff trying the site in a coded browser with the clock unmoved: the stream alone can't tell them from a participant. */
  const STAFF: Person = { cohort: "STAF-2222", who: "guest" };
  const staff: Recorded[] = [
    ev(STAFF, D0, "s1", "lesson_opened", opened),
    ev(STAFF, D0, "s1", "practice_set_started", started("set-s1", "lesson")),
    ev(STAFF, D0, "s1", "practice_answer_checked", answer("s-1")),
    ev(STAFF, D1, "s2", "practice_answer_checked", answer("s-2")),
  ];

  it("counts only the codes on the participants' list", () => {
    const withStaff = report([...cohort, ...staff], OPTIONS);
    expect(withStaff).toEqual({ ...report(cohort, OPTIONS), notParticipants: staff.length });
    expect(withStaff.people).toBe(4);
    expect(withStaff.participantsNamed).toBe(true);
  });

  it("without a list counts staff too, and says that nothing in it is a finding", () => {
    const unnamed = report([...cohort, ...staff], { observedThrough: "2026-12-09" });
    expect(unnamed.people).toBe(5);
    expect(unnamed.participantsNamed).toBe(false);
    expect(inWords(unnamed)[0]).toContain("Nothing below is a finding about students");
    expect(inWords(report(cohort, OPTIONS)).join("\n")).not.toContain("Nothing below is a finding");
  });

  it("counts nothing after the last day it covers, and says how much was left out", () => {
    // P1 comes back on day 7. A report through day 3 must not know that.
    const early = report(cohort, { ...OPTIONS, observedThrough: D2 });
    const cut = report(cohort.filter((e) => e.meta.day <= D2), { ...OPTIONS, observedThrough: D2 });
    expect(early).toEqual({ ...cut, afterWindow: early.afterWindow });
    expect(early.afterWindow).toBe(cohort.filter((e) => e.meta.stream === "cohort" && e.meta.day > D2).length);
    expect(early.afterWindow).toBeGreaterThan(0);
    expect(early.returning).toEqual({ count: 2, of: 3 });
    expect(inWords(early).join("\n")).toContain(`${early.afterWindow} after the last day covered`);
    expect(report(cohort, OPTIONS).afterWindow).toBe(0);
  });

  it("shows the ideas someone got wrong that never came due, instead of dropping the person", () => {
    // P3 gets two ideas wrong and never opens their mistakes again. P1 gets one wrong that does come due.
    const wrong = (skill: string, id: string): StudyEvents["practice_answer_checked"] => ({ ...answer(id), skill });
    const more = [
      ev(P3, D0, "c1", "practice_answer_checked", wrong("area", "c-w1")),
      ev(P3, D0, "c1", "practice_answer_checked", wrong("area", "c-w1b")),
      ev(P3, D0, "c1", "practice_answer_checked", wrong("tangent", "c-w2")),
      ev(P1, D0, "a1", "practice_answer_checked", wrong("area", "a-w1")),
      // Right answers and answers with no idea named say nothing about a follow-up.
      ev(P3, D0, "c1", "practice_answer_checked", { ...wrong("units", "c-r1"), outcome: "right" }),
    ];
    const r = report([...cohort, ...more], OPTIONS);
    expect(r.correction).toMatchObject({ count: 2, of: 3, neverDue: 2 });
    expect(r.delayedAccuracy).toEqual(report(cohort, OPTIONS).delayedAccuracy);
    expect(inWords(r).join("\n")).toContain("Got wrong and never shown as due, because the person did not open their mistakes again or the record ends first: 2.");
  });

  // The audit's example: active on 22 and 29 December, reported through 23 December.
  it("knows nothing of 29 December in a report through 23 December", () => {
    const P: Person = { cohort: "EEEE-2222", who: "guest" };
    const record = [
      ev(P, "2026-12-22", "e1", "practice_set_started", started("set-e1", "lesson")),
      ev(P, "2026-12-22", "e1", "practice_answer_checked", answer("e-1")),
      ev(P, "2026-12-29", "e2", "practice_answer_checked", answer("e-2")),
      ev(P, "2026-12-29", "e2", "practice_set_completed", done("set-e1")),
    ];
    const through = (day: string) => report(record, { observedThrough: day, participants: [P.cohort] });
    expect(through("2026-12-23")).toMatchObject({
      events: 2,
      afterWindow: 2,
      sessions: 1,
      practiceCompletion: { count: 0, of: 1 },
      returning: { count: 0, of: 1 },
      retention7: { count: 0, of: 0, onDay7: 0, censored: 1 },
    });
    // The last day is counted: through the 29th the return is seen, and it is day seven.
    expect(through("2026-12-29")).toMatchObject({ events: 4, afterWindow: 0, returning: { count: 1, of: 1 }, retention7: { count: 1, of: 1, onDay7: 1, censored: 0 } });
    // The day before it, the seven days are not over.
    expect(through("2026-12-28")).toMatchObject({ events: 2, afterWindow: 2, retention7: { count: 0, of: 0, censored: 1 } });
  });
});
