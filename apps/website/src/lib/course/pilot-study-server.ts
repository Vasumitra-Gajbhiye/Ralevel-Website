import "server-only";

// Reads and saves the student test for staff. Callers check access first. A
// change is worked out in `applyAction` and saved in one write that only
// succeeds if nobody else changed the document meanwhile.

import connectDB from "@/lib/mongodb";
import CoursePilotStudy from "@/models/coursePilotStudy";
import { coverageTotals, pointCoverage, type PointCoverage } from "./content/coverage";
import { ContentError } from "./content/errors";
import { plannedCourse, listItems } from "./content/store";
import type { Item } from "./content/types";
import type { Actor } from "./content/workflow";
import type { CourseKey } from "./ids";
import { emptyStudy, MAX_ENTRIES, pilotGates, type GateInput, type PilotAction, type Problem, type Student, type StudyDoc } from "./pilot-study";
import type { CourseEntry } from "./registry";
import { countOpenReports } from "./reports-server";

const stale = () => new ContentError(409, "Someone else changed this while you had it open. Reload to see the latest.", "stale");
const gone = (what: string) => new ContentError(404, `That ${what} isn’t there any more. Reload to see the latest.`, "stale");
const full = (what: string) => new ContentError(422, `That’s enough ${what} for now. Remove one first.`);

/** The saved record for a course, or an empty one nobody has written to yet. */
export async function readStudy(course: CourseKey): Promise<StudyDoc> {
  await connectDB();
  const stored = await CoursePilotStudy.findById(course).lean<(StudyDoc & { _id: string }) | null>();
  if (!stored) return emptyStudy();
  const { version, lastStudent, students, problems, decision } = stored;
  return { version, lastStudent, students, problems, decision: decision ?? null };
}

export type CourseReadiness = Pick<GateInput, "coverage" | "openReports"> & {
  /** Every syllabus point that has been transcribed, with its level and what blocks it. */
  points: PointCoverage[];
  totals: ReturnType<typeof coverageTotals>;
};

/**
 * Syllabus points and open reports, from the same items and the same count of
 * open reports the coverage page uses. The staff gate and the rehearsal
 * preflight both call this, so they cannot disagree about what is ready or why.
 */
export async function courseReadiness(entry: CourseEntry, items?: readonly Item[]): Promise<CourseReadiness> {
  const course = entry.edition.key as CourseKey;
  const [all, reports] = await Promise.all([items ?? listItems(course), countOpenReports(course)]);
  const planned = plannedCourse(entry, all);
  const points = entry.edition.chapters
    .flatMap((c) => c.topics)
    .filter((t) => t.points.length > 0)
    .flatMap((t) => pointCoverage(planned, planned.banks.find((b) => b.topicId === t.id), all, t.id, { reports }));
  return {
    // Approved is not enough to grow: each part must have been checked by someone who didn't write it,
    // with nothing being changed and no student report open.
    coverage: { ready: points.filter((p) => p.pilotReady).length, total: points.length },
    openReports: [...reports.values()].reduce((a, b) => a + b, 0),
    points,
    totals: coverageTotals(points),
  };
}

const withStudent = (doc: StudyDoc, number: number, change: (s: Student) => Student | null) => {
  if (!doc.students.some((s) => s.number === number)) throw gone("student");
  return { ...doc, students: doc.students.flatMap((s) => (s.number === number ? (change(s) ?? []) : [s])) };
};
const withProblem = (doc: StudyDoc, id: string, change: (p: Problem) => Problem | null) => {
  if (!doc.problems.some((p) => p.id === id)) throw gone("problem");
  return { ...doc, problems: doc.problems.flatMap((p) => (p.id === id ? (change(p) ?? []) : [p])) };
};

/** What happens to the record for one action. Pure apart from the new problem's id. `readiness` is only needed to decide "grow". */
export function applyAction(doc: StudyDoc, input: PilotAction, actor: Actor, readiness: Pick<GateInput, "coverage" | "openReports"> | null, now = new Date()): StudyDoc {
  const at = now.toISOString();
  switch (input.action) {
    case "add_student": {
      if (doc.students.length >= MAX_ENTRIES) throw full("students");
      const number = Math.max(doc.lastStudent, ...doc.students.map((s) => s.number)) + 1;
      const { device, tasks, remove } = input;
      return { ...doc, lastStudent: number, students: [...doc.students, { number, device, tasks, remove, at }] };
    }
    case "edit_student": {
      const { device, tasks, remove } = input;
      return withStudent(doc, input.number, (s) => ({ ...s, device, tasks, remove }));
    }
    case "remove_student":
      return withStudent(doc, input.number, () => null);
    case "add_problem":
      if (doc.problems.length >= MAX_ENTRIES) throw full("problems");
      return { ...doc, problems: [...doc.problems, { id: crypto.randomUUID(), title: input.title, serious: input.serious, status: "open", at }] };
    case "edit_problem":
      return withProblem(doc, input.id, (p) => ({ ...p, title: input.title, serious: input.serious }));
    case "set_problem_status":
      return withProblem(doc, input.id, (p) => ({ ...p, status: input.status }));
    case "remove_problem":
      return withProblem(doc, input.id, () => null);
    case "move_problem_up": {
      const i = doc.problems.findIndex((p) => p.id === input.id);
      if (i < 0) throw gone("problem");
      const problems = [...doc.problems];
      if (i > 0) [problems[i - 1], problems[i]] = [problems[i], problems[i - 1]];
      return { ...doc, problems };
    }
    case "decide": {
      if (!actor.canReview) throw new ContentError(403, "Only a reviewer can record this decision.");
      if (input.decision === "grow") {
        // With no numbers to go on, nothing can be shown to be ready.
        const none = { coverage: { ready: 0, total: 0 }, openReports: 0 };
        const unmet = pilotGates({ ...(readiness ?? none), study: doc }).filter((g) => !g.met);
        if (unmet.length) throw new ContentError(422, "The course isn’t ready to grow yet.", "problems", unmet.map((g) => `${g.label}: ${g.detail}`));
      }
      const { userId, name } = actor;
      return { ...doc, decision: { decision: input.decision, note: input.note, by: { userId, name }, at } };
    }
  }
}

/** Saves one change to the record. `version` is the one the person was looking at. */
export async function changeStudy(course: CourseKey, version: number, change: (doc: StudyDoc) => StudyDoc): Promise<StudyDoc> {
  const doc = await readStudy(course);
  if (doc.version !== version) throw stale();
  const next = { ...change(doc), version: doc.version + 1 };

  if (doc.version === 0) {
    try {
      await CoursePilotStudy.create({ _id: course, ...next });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw stale();
      throw error;
    }
  } else {
    const { matchedCount } = await CoursePilotStudy.replaceOne({ _id: course, version: doc.version }, next);
    if (!matchedCount) throw stale();
  }
  return next;
}

/** Runs one action from the staff route. */
export async function runPilotAction(entry: CourseEntry, actor: Actor, input: PilotAction, now = new Date()): Promise<{ version: number }> {
  const course = entry.edition.key as CourseKey;
  // Refuse before reading anything, so a writer learns nothing from the answer.
  if (input.action === "decide" && !actor.canReview) throw new ContentError(403, "Only a reviewer can record this decision.");
  const readiness = input.action === "decide" && input.decision === "grow" ? await courseReadiness(entry) : null;
  const { version } = await changeStudy(course, input.version, (doc) => applyAction(doc, input, actor, readiness, now));
  return { version };
}
