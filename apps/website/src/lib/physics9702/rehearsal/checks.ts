// What must be true before a rehearsal starts, worked out from facts someone
// else collected. Pure, so every failure can be tested without a database.
// Each failed check says what is missing and how to put it right: a rehearsal
// must never open as an empty course with nobody told why.

import type { AnalyticsPolicy } from "@/lib/analytics/policy";

export type CheckStatus = "pass" | "fail" | "warn";
export type CheckResult = { id: string; title: string; status: CheckStatus; detail: string };

export type Facts = {
  database: string;
  /** What the site will decide with the developer's own env files and the rehearsal's switches. */
  analytics: AnalyticsPolicy;
  /** The same, if the files also held a project token and developer reporting was on. */
  analyticsWorstCase: AnalyticsPolicy;
  redisEnabled: boolean;
  pilot: { examYear2027: boolean; examYear2028: boolean; years: string | null };
  /** The published record that gives the lesson its address. */
  route: { expected: string | null; found: boolean };
  /** Published lessons in the course, by topic ID. */
  lessons: string[];
  lesson: { planned: string[]; served: { id: string; revision: number; approved: boolean }[] } | null;
  questions: {
    current: number;
    approved: number;
    withdrawn: number;
    skills: number;
    skillsWithoutOrdinary: string[];
    skillsWithoutReserve: string[];
    lessonChecksMissing: string[];
    /** Typed-number questions, and those still marked by the old "within a range" rule. */
    numeric: number;
    oldMarking: string[];
    /** Smaller steps served after two misses, and those no reviewer has approved. They aren't questions, so nothing else counts them. */
    smaller: number;
    smallerDrafts: string[];
  } | null;
  /** Syllabus points at each level, as the staff coverage page counts them. */
  points: {
    total: number;
    written: number;
    /** Every part approved, by anyone, the writer included. */
    approved: number;
    /** Approved, and checked by an account that didn't write it. */
    reviewed: number;
    pilotReady: number;
    /** Open student reports across the course, counted as the staff gate counts them. */
    openReports: number;
    /** Each point that is not ready, with every reason, in the staff page's own words. */
    blocked: string[];
    notWritten: string[];
    countedTwice: string[];
  };
  /** "Report an issue" reports held in this database, and whether the site would store a new one. */
  reports: { open: number; closed: number };
  /** Saved answers that name a revision of a question older than the one now served. */
  olderRevisions: { answers: number; questions: string[] };
  /** Items staff have changed, so the database copy is served in place of the code. */
  overrides: { id: string; live: number | null; latest: number; hidden: boolean }[];
  glossary: { needed: string[]; missing: string[] };
  library: { physicsPapers: number; physicsSyllabus: boolean; history: boolean };
  decks: { physicsLive: number; mappedToLesson: number };
  accounts: { key: string; found: boolean; open: number; cleared: number; expect: { open: number; cleared: number }; foreignRows: number }[];
  /** Accounts that aren't the fixture's. A guest-only test should have none. */
  otherAccounts: number;
  staff: { writers: number; reviewers: number };
  indexes: { collection: string; missing: string[] }[];
  fixture: { version: number; differing: string[] };
};

const list = (items: readonly string[]) => items.join(", ");

export function evaluate(f: Facts): CheckResult[] {
  const SEED = `pnpm pilot:seed --db ${f.database} --disposable`;
  const out: CheckResult[] = [];
  const add = (id: string, title: string, status: CheckStatus, detail: string) => out.push({ id, title, status, detail });
  const need = (id: string, title: string, ok: boolean, good: string, bad: string) => add(id, title, ok ? "pass" : "fail", ok ? good : bad);

  add("database", "Disposable local database", "pass", `${f.database} on 127.0.0.1:27028. Wiped when the test service restarts.`);

  need(
    "analytics",
    "Nothing is reported",
    !f.analytics.live && !f.analyticsWorstCase.live,
    `Off (${f.analytics.reason}). It stays off with a project token and developer reporting switched on (${f.analyticsWorstCase.reason}).`,
    `Reporting would be on (${f.analytics.live ? f.analytics.reason : f.analyticsWorstCase.reason}). Do not start: a rehearsal must send nothing.`,
  );
  need("cache", "No shared cache", !f.redisEnabled, "Redis is off, so nothing is shared with the development database.", "REDIS_ENABLED is on. Start the site with pnpm pilot:dev, which turns it off.");

  need(
    "year",
    "Exam year 2027 only",
    f.pilot.examYear2027 && !f.pilot.examYear2028 && f.pilot.years === "2025-2027",
    "The pilot answers for exam year 2027 (syllabus 2025–2027) and for no other year.",
    !f.pilot.examYear2027
      ? "The pilot switch is off for exam year 2027. Start the site with pnpm pilot:dev."
      : `The pilot would answer for another exam year, or for syllabus ${f.pilot.years ?? "none"}.`,
  );

  need(
    "route",
    "The lesson has its address",
    f.route.found,
    `A published record matches ${f.route.expected}.`,
    f.route.expected
      ? `Missing fixture: no published Topic record matches ${f.route.expected}. Without it the course lists no 2.1 and the lesson is a 404. Run: ${SEED}`
      : "The edition has no frozen address for 2.1.",
  );
  need(
    "neighbour",
    "An older lesson sits beside it",
    f.lessons.some((id) => id !== "2.1"),
    `Published lessons: ${list(f.lessons)}.`,
    `Missing fixture: no older lesson beside 2.1, so reviewed and older lessons can't be told apart on the course page. Run: ${SEED}`,
  );

  if (!f.lesson) {
    add("lesson", "The reviewed lesson is served", "fail", "No 2.1 lesson would be served. Is the pilot switch on?");
  } else {
    const missing = f.lesson.planned.filter((id) => !f.lesson!.served.some((s) => s.id === id));
    const served = f.lesson.served.map((s) => `${s.id} r${s.revision}${s.approved ? " approved" : " draft"}`);
    need(
      "lesson",
      "Every lesson section is served",
      missing.length === 0,
      `${list(served)}.`,
      `Not served: ${list(missing)}. A section hidden or never written leaves a gap in the lesson.`,
    );
    const drafts = f.lesson.served.filter((s) => !s.approved).length;
    add(
      "lesson-review",
      "Lesson sections approved by a Physics reviewer",
      drafts ? "warn" : "pass",
      drafts ? `${drafts} of ${f.lesson.served.length} are unreviewed drafts. Fine for internal QA. Not for students.` : "All approved.",
    );
  }

  if (!f.questions) {
    add("questions", "Questions are served", "fail", "No 2.1 questions would be served. Is the pilot switch on?");
  } else {
    const q = f.questions;
    const gaps = [
      ...q.skillsWithoutOrdinary.map((s) => `${s} has no ordinary question`),
      ...q.skillsWithoutReserve.map((s) => `${s} has no question kept back for a later day`),
      ...q.lessonChecksMissing.map((s) => `the lesson's question ${s} is not served`),
    ];
    need(
      "questions",
      "Every idea can be practised and asked again",
      gaps.length === 0,
      `${q.current} questions across ${q.skills} ideas, each with one kept back for a later day. ${q.withdrawn} withdrawn.`,
      `${list(gaps)}.`,
    );
    need(
      "marking",
      "Typed numbers are marked by a stated rule",
      q.oldMarking.length === 0,
      `All ${q.numeric} say how they are marked: the exact value or a correct rounding of it, or a stated reading range.`,
      `${q.oldMarking.length} of ${q.numeric} are still marked “right within a range”, which accepts wrong answers: ${list(q.oldMarking)}. A stored copy from before the marking rule is being served. Seed a clean database, or have staff save a new revision that states the rule.`,
    );
    add(
      "question-review",
      "Questions approved by a Physics reviewer",
      q.approved < q.current ? "warn" : "pass",
      q.approved < q.current ? `${q.current - q.approved} of ${q.current} are unreviewed drafts. Fine for internal QA. Not for students.` : "All approved.",
    );
    add(
      "smaller-review",
      "Smaller steps approved by a Physics reviewer",
      q.smallerDrafts.length ? "warn" : "pass",
      q.smallerDrafts.length
        ? `${q.smallerDrafts.length} of ${q.smaller} are unreviewed drafts: ${list(q.smallerDrafts)}. Fine for internal QA. Not for students.`
        : q.smaller
          ? "All approved."
          : "None served.",
    );
  }

  {
    const p = f.points;
    const gaps = [...p.notWritten.map((g) => `Not all written: ${g}`), ...p.countedTwice.map((g) => `Counted twice: ${g}`)];
    const ready = p.total > 0 && p.pilotReady === p.total;
    add(
      "points",
      "Syllabus points ready for a pilot",
      ready ? "pass" : "warn",
      ready
        ? `All ${p.total}: each part was checked by an account that didn’t write it, nothing is being changed and no report is open. That shows two accounts were involved, not that either belongs to a Physics teacher.`
        : `${p.pilotReady} of ${p.total} ready for a pilot. ${p.reviewed} checked by someone who didn’t write them, ${p.approved} approved, ${p.written} written.${gaps.length ? ` ${gaps.join(" ")}` : ""} Fine for internal QA. Not for students.`,
    );
    const { open, closed } = f.reports;
    add(
      "reports",
      "Reports from “Report an issue”",
      open ? "warn" : "pass",
      open
        ? `${open} open${closed ? ` and ${closed} closed` : ""}. Each holds what someone typed, and an open one blocks its syllabus point on the staff page and here alike. Read them on the staff reports page.`
        : `None open${closed ? `, ${closed} closed and still held` : ", and none held"}.`,
    );
    const old = f.olderRevisions;
    add(
      "older-revisions",
      "Saved answers on an older version of a question",
      old.answers ? "warn" : "pass",
      old.answers
        ? `${old.answers} saved answer(s) were marked against a version that has since been replaced: ${list(old.questions)}. Those sets keep the marking they began with. Count them apart, and use a new profile or account for anyone whose results matter.`
        : "None. Every saved answer was marked against the version now served.",
    );
  }

  add(
    "overrides",
    "Which version is served",
    "pass",
    f.overrides.length
      ? `Staff have changed ${f.overrides.length} item(s), so the database copy is served for: ${list(
          f.overrides.map((o) => `${o.id.split(":").slice(-1)[0]} (live ${o.live ?? "none"}, latest ${o.latest}${o.hidden ? ", hidden" : ""})`),
        )}.`
      : "No staff changes. Every section and question is the newest revision in the code.",
  );

  need(
    "glossary",
    "Glossary words the lesson links to",
    f.glossary.missing.length === 0,
    `All ${f.glossary.needed.length} are present.`,
    `Missing fixture: no glossary entry for ${list(f.glossary.missing)}. Their links in the lesson would show nothing. Run: ${SEED}`,
  );
  need(
    "library",
    "Community library and past papers",
    f.library.physicsSyllabus && f.library.physicsPapers > 0 && f.library.history,
    `Physics has its syllabus and ${f.library.physicsPapers} paper links. History is there for the old papers link.`,
    `Missing fixture: ${[!f.library.physicsSyllabus && "the Physics library row with its 9702 syllabus", !f.library.physicsPapers && "Physics past papers", !f.library.history && "the History library row"].filter(Boolean).join(", ")}. Search for "9702 past papers" would find nothing. Run: ${SEED}`,
  );
  need(
    "decks",
    "Flashcards: general deck only",
    f.decks.physicsLive > 0 && f.decks.mappedToLesson === 0,
    `${f.decks.physicsLive} general Physics deck, and none linked to 2.1, so the lesson must offer no topic flashcards.`,
    f.decks.physicsLive === 0
      ? `Missing fixture: no live Physics deck, so the "All Physics flashcards" link can't be checked. Run: ${SEED}`
      : `${f.decks.mappedToLesson} card link(s) to 2.1 exist. The missing-deck case is no longer being tested.`,
  );

  for (const a of f.accounts) {
    const ok = a.found && a.open === a.expect.open && a.cleared === a.expect.cleared && a.foreignRows === 0;
    need(
      `account-${a.key}`,
      `Synthetic student ${a.key.toUpperCase()}`,
      ok,
      `${a.open} idea(s) to check again and ${a.cleared} cleared, and no row belonging to anyone else.`,
      !a.found
        ? `Missing fixture: synthetic student ${a.key.toUpperCase()} and their history. Run: ${SEED}`
        : a.foreignRows
          ? `${a.foreignRows} of this student's rows carry another student's answers. Stop: accounts are not separate.`
          : `Has ${a.open} to check again and ${a.cleared} cleared, expected ${a.expect.open} and ${a.expect.cleared}. The questions or the rules changed since the fixture was written.`,
    );
  }
  add(
    "other-accounts",
    "No other accounts",
    f.otherAccounts ? "warn" : "pass",
    f.otherAccounts
      ? `${f.otherAccounts} account(s) besides the two synthetic ones. Expected once staff sign in. A guest-only test with students should have none of theirs.`
      : "Only the two synthetic students.",
  );
  add(
    "staff",
    "Someone can record observations",
    f.staff.writers ? "pass" : "warn",
    f.staff.writers
      ? `${f.staff.writers} account(s) can open the staff pages, ${f.staff.reviewers} can approve.`
      : "No staff account in this database yet, so the student-test page can't be opened. Not needed to try the lesson as a guest.",
  );

  const missing = f.indexes.filter((i) => i.missing.length);
  need(
    "indexes",
    "Indexes that keep answers unique",
    missing.length === 0,
    `Every unique index the code declares exists, across ${f.indexes.length} collections.`,
    `Missing: ${missing.map((i) => `${i.collection} (${list(i.missing)})`).join("; ")}. Without them a repeated answer could be saved twice. Run: ${SEED}`,
  );
  need(
    "fixture",
    `Fixture version ${f.fixture.version}`,
    f.fixture.differing.length === 0,
    "Every public record matches this version of the code.",
    `These records are missing or differ from this version: ${list(f.fixture.differing)}. Run: ${SEED}`,
  );

  add(
    "browser",
    "Each participant's browser",
    "warn",
    "Not something this command can see. Open /practice/rehearsal-check in each participant's own browser profile: it checks storage, earlier work, the test clock and sign-in.",
  );
  return out;
}

export const passed = (results: readonly CheckResult[]) => results.every((r) => r.status !== "fail");
