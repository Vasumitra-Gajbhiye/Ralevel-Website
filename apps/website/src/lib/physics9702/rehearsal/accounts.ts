// Two made-up students with a study history each, for checking that one
// account never shows another's work and that a returning student gets the
// right next task. Nobody real: the names say so and the addresses use a
// domain that can never exist. Pure: seed.ts sends these through the same
// code that saves a signed-in student's work.

import type { Question, QuestionBank } from "@/lib/course/questions/types";
import type { AnswerInput } from "@/lib/course/practice/types";
import type { SyncOp } from "@/lib/study/sync-types";
import { fixtureId } from "./content";

export const COURSE = "cambridge/physics/9702/2025-2027";
const COURSE_ID = "cambridge/physics/9702";
const TOPIC = "2.1";
const LESSON = "2.1 Equations of motion";
const LESSON_PATH = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";

export type SyntheticAccount = {
  key: "a" | "b";
  id: string;
  name: string;
  email: string;
  timeZone: string;
  /** What the notebook must show after seeding, for the preflight. */
  expect: { open: number; cleared: number };
};

export const ACCOUNTS: readonly SyntheticAccount[] = [
  {
    key: "a",
    id: fixtureId("account:a"),
    name: "Synthetic student A",
    email: "synthetic-student-a@rehearsal.invalid",
    timeZone: "Asia/Kolkata",
    expect: { open: 3, cleared: 0 },
  },
  {
    key: "b",
    id: fixtureId("account:b"),
    name: "Synthetic student B",
    email: "synthetic-student-b@rehearsal.invalid",
    timeZone: "Europe/London",
    expect: { open: 0, cleared: 1 },
  },
];

export const isSyntheticEmail = (email: string) => /@rehearsal\.invalid$/.test(email);

/**
 * A number as a student would type it: ten significant figures at most, which
 * is all the marker reads. A worked-out value such as 15 − 9.81 × 2 is stored
 * as −4.620000000000001, and typing that in full is refused before marking.
 */
const typed = (value: number) => String(Number(value.toPrecision(10)));

/** One sitting: what was done, and the moment the account heard about it. */
export type Sitting = { now: Date; ops: SyncOp[] };

const right = (q: Question): AnswerInput =>
  q.format === "choice" ? { choice: q.answer } : { text: typed(q.answer.value), unit: q.answer.unit };

/** Marked, and wrong: the first wrong choice, or the first mix-up a number question lists. */
const wrong = (q: Question): AnswerInput =>
  q.format === "choice" ? { choice: q.choices.find((c) => c.id !== q.answer)!.id } : { text: typed(q.slips[0].value), unit: q.answer.unit };

type Picked = { question: Question; section: string; check: boolean; reserve: boolean };

/** The newest revision of every question, in the order the bank lists them. */
function pool(bank: QuestionBank, checks: readonly string[]): Picked[] {
  const newest = new Map<string, Question>();
  for (const q of bank.questions) if (!q.withdrawn && (newest.get(q.id)?.revision ?? 0) < q.revision) newest.set(q.id, q);
  return [...newest.values()].map((question) => ({
    question,
    section: bank.skills.find((s) => s.id === question.skill)!.section,
    check: checks.includes(question.id),
    reserve: bank.reserves[question.skill] === question.id,
  }));
}

const MINUTE = 60_000;

/**
 * Student A: one set of five with two misses and a hint, then a missed
 * question in the lesson and an extra one straight after it. A section saved
 * and a place kept. Three ideas are left to check again.
 *
 * Student B: one miss, then the question kept back for that idea answered
 * right the next day without the hint, so it is cleared. Lesson marked read.
 */
export function histories(
  bank: QuestionBank,
  checks: readonly string[],
  /** The sections students get now, each with the revision a student who saves it today would keep. */
  lesson: readonly { id: string; revision: number }[],
): Record<"a" | "b", Sitting[]> {
  const need = <T,>(value: T | undefined, what: string): T => {
    if (value === undefined) throw new Error(`The question bank has no ${what}. The synthetic histories need one.`);
    return value;
  };
  const sections = lesson.map((s) => s.id);
  const savedRevision = need(lesson.find((s) => s.id === "motion-graphs"), "lesson section called motion-graphs").revision;
  const all = pool(bank, checks);
  const ordinary = all.filter((p) => !p.check && !p.reserve);
  const inSection = (section: string) => ordinary.filter((p) => p.section === section);
  const attempt = (set: string, label: string, p: Picked, answer: AnswerInput, at: number, extra: { hint?: boolean; extra?: boolean } = {}): SyncOp => ({
    type: "attempt",
    course: COURSE,
    submission: `rehearsal-${label}`,
    set,
    id: p.question.id,
    revision: p.question.revision,
    answer,
    hint: extra.hint ?? false,
    ...(extra.extra && { extra: true }),
    at,
  });

  /* ------------------------------- Student A ------------------------------ */
  const a0 = Date.parse("2026-12-01T09:00:00Z");
  const setA = "rehearsal-a-set-1";
  // One question from each section, as a short set draws them.
  const five = sections.map((section) => need(inSection(section)[0], `ordinary question in "${section}"`));
  const missed = new Set(["motion-graphs", "free-fall"]);
  const hinted = "equations";
  const setOps = five.map((p, i) =>
    attempt(setA, `a-set-${i + 1}`, p, missed.has(p.section) ? wrong(p.question) : right(p.question), a0 + i * 2 * MINUTE, { hint: p.section === hinted }),
  );
  const check = need(all.find((p) => p.check && p.section === "quantities"), "lesson question in Describing motion");
  const place = `check:${COURSE}/${TOPIC}#${check.section}/${check.question.id}`;
  // The extra question is on the same idea, and one the set didn't use.
  const similar = need(
    ordinary.find((p) => p.question.skill === check.question.skill && !five.includes(p)),
    `second question on "${check.question.skill}"`,
  );
  const a: Sitting[] = [
    {
      now: new Date(a0 + 30 * MINUTE),
      ops: [
        ...setOps,
        attempt(place, "a-check", check, wrong(check.question), a0 + 20 * MINUTE),
        attempt(place, "a-check-extra", similar, right(similar.question), a0 + 22 * MINUTE, { extra: true }),
        {
          type: "save",
          saved: true,
          at: a0 + 24 * MINUTE,
          item: { course: COURSE, topicId: TOPIC, section: "motion-graphs", revision: savedRevision, title: "Motion graphs", lesson: LESSON, at: a0 + 24 * MINUTE },
        },
        {
          type: "place",
          course: COURSE_ID,
          at: a0 + 25 * MINUTE,
          reading: { path: `${LESSON_PATH}#motion-graphs`, title: LESSON, topicId: TOPIC, section: "Motion graphs", at: a0 + 25 * MINUTE },
        },
      ],
    },
  ];

  /* ------------------------------- Student B ------------------------------ */
  const b0 = Date.parse("2026-12-01T16:00:00Z");
  const first = need(inSection("projectiles")[0], "ordinary question in Motion in two directions");
  const keptBack = need(
    all.find((p) => p.reserve && p.question.skill === first.question.skill),
    `question kept back for "${first.question.skill}"`,
  );
  const b: Sitting[] = [
    { now: new Date(b0 + 10 * MINUTE), ops: [attempt("rehearsal-b-set-1", "b-miss", first, wrong(first.question), b0)] },
    {
      now: new Date(b0 + 24 * 60 * MINUTE + 10 * MINUTE),
      ops: [
        attempt("rehearsal-b-review-1", "b-later", keptBack, right(keptBack.question), b0 + 24 * 60 * MINUTE),
        { type: "read", course: COURSE_ID, topicId: TOPIC, read: true, at: b0 + 24 * 60 * MINUTE + 5 * MINUTE },
      ],
    },
  ];
  return { a, b };
}
