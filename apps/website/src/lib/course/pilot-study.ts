import { z } from "zod";

// The student test for the Physics 9702 pilot: what volunteers did, what went
// wrong, and whether the course is ready to grow. Client-safe: no database
// imports. Nothing here names a student.

export const DEVICES = ["phone", "laptop"] as const;
export type Device = (typeof DEVICES)[number];
export const DEVICE_LABELS: Record<Device, string> = { phone: "Phone", laptop: "Laptop" };

export const OUTCOMES = ["alone", "helped", "stopped", "not_tried"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_LABELS: Record<Outcome, string> = {
  alone: "Did it alone",
  helped: "Needed help",
  stopped: "Got stuck and stopped",
  not_tried: "Not tried yet",
};

/** What each student is asked to do. `short` names it in a list, `say` is read out, and `alone` is what counts as doing it alone. */
export const TASKS = [
  {
    title: "Find the graph lesson and explain area and gradient",
    short: "Graph lesson",
    say: "Start on the home page. Find the notes on velocity–time graphs. Then tell me what the gradient shows, and what the area shows.",
    alone: "They get to Motion graphs, say the gradient is the acceleration and say the area is the displacement.",
  },
  {
    title: "Recover from a wrong answer",
    short: "Wrong answer",
    say: "Practise questions on equations of motion. When you get one wrong, find out why, then try another one like it. Tell me what you did differently.",
    alone: "They open a similar question after a wrong answer and say what they changed. If they get everything right, ask them to choose a wrong answer on purpose.",
  },
  {
    title: "Find a saved section, then the question for a later day",
    short: "Saved section",
    say: "Save a part of the lesson you’d like to come back to. Leave the page, then find it again. On another day: find the question you were asked to come back to, and answer it.",
    alone: "They find the saved part without the back button and, at least a day later, answer the question kept for them.",
  },
] as const;

export const PROBLEM_STATUSES = ["open", "fixed", "checked"] as const;
export type ProblemStatus = (typeof PROBLEM_STATUSES)[number];
export const PROBLEM_LABELS: Record<ProblemStatus, string> = {
  open: "Open",
  fixed: "Fixed",
  checked: "Fixed and tried again",
};
export const SERIOUS_HELP = "Wrong Physics, wrong marking, private data or a dead end";

export const DECISIONS = ["grow", "wait"] as const;
export type DecisionKind = (typeof DECISIONS)[number];
export const DECISION_LABELS: Record<DecisionKind, string> = { grow: "Grow the course", wait: "Wait and fix things first" };

/** Students who count towards the check, and how many of them must finish each task alone. */
export const FIRST_STUDENTS = 5;
export const NEEDED_ALONE = 4;
/** Enough for a pilot, and stops one document growing without limit. */
export const MAX_ENTRIES = 60;

export const NOTE_MAX = 300;
export const TITLE_MAX = 160;
export const DECISION_NOTE_MAX = 500;

export type TaskResult = { outcome: Outcome; note: string };
export type Student = {
  /** Given by the server. Never reused, even after a student is removed. */
  number: number;
  device: Device;
  tasks: [TaskResult, TaskResult, TaskResult];
  /** What they would take away. */
  remove: string;
  at: string;
};
export type Problem = { id: string; title: string; serious: boolean; status: ProblemStatus; at: string };
export type Decision = { decision: DecisionKind; note: string; by: { userId: string; name: string }; at: string };

export type Study = { students: Student[]; problems: Problem[]; decision: Decision | null };
/** What is stored. `version` goes up with every change, `lastStudent` is the highest number given so far. */
export type StudyDoc = Study & { version: number; lastStudent: number };

export const emptyStudy = (): StudyDoc => ({ version: 0, lastStudent: 0, students: [], problems: [], decision: null });

/* --------------------------------- Actions -------------------------------- */

const text = (max: number) => z.string().trim().max(max, `Keep it to ${max} characters or fewer`);
const result = z.object({ outcome: z.enum(OUTCOMES), note: text(NOTE_MAX).default("") }).strict();
const studentFields = {
  device: z.enum(DEVICES),
  tasks: z.tuple([result, result, result]),
  remove: text(NOTE_MAX).default(""),
};
const problemFields = { title: text(TITLE_MAX).min(1, "Say what the problem is"), serious: z.boolean() };
const base = { course: z.string().min(1).max(100), version: z.number().int().min(0) };
const number = z.number().int().min(1);
const id = z.string().uuid();

export const pilotActionSchema = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("add_student"), ...studentFields }).strict(),
  z.object({ ...base, action: z.literal("edit_student"), number, ...studentFields }).strict(),
  z.object({ ...base, action: z.literal("remove_student"), number }).strict(),
  z.object({ ...base, action: z.literal("add_problem"), ...problemFields }).strict(),
  z.object({ ...base, action: z.literal("edit_problem"), id, ...problemFields }).strict(),
  z.object({ ...base, action: z.literal("set_problem_status"), id, status: z.enum(PROBLEM_STATUSES) }).strict(),
  z.object({ ...base, action: z.literal("move_problem_up"), id }).strict(),
  z.object({ ...base, action: z.literal("remove_problem"), id }).strict(),
  z.object({ ...base, action: z.literal("decide"), decision: z.enum(DECISIONS), note: text(DECISION_NOTE_MAX).min(1, "Say why") }).strict(),
]);
export type PilotAction = z.infer<typeof pilotActionSchema>;

/* ---------------------------------- Gates --------------------------------- */

export type Gate = { id: "points" | "tasks" | "serious" | "top-problems"; label: string; met: boolean; detail: string };

export type GateInput = {
  coverage: { ready: number; total: number };
  openReports: number;
  study: Pick<Study, "students" | "problems">;
};

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The four checks the course must pass before it grows. Pure. */
export function pilotGates({ coverage, openReports, study }: GateInput): Gate[] {
  const { students, problems } = study;

  const first = [...students].sort((a, b) => a.number - b.number).slice(0, FIRST_STUDENTS);
  const alone = TASKS.map((_, i) => first.filter((s) => s.tasks[i]?.outcome === "alone").length);
  const enough = first.length >= FIRST_STUDENTS;

  const unfinished = problems.filter((p) => p.serious && p.status !== "checked").length;
  const trouble = [
    unfinished > 0 && `${count(unfinished, "serious problem")} still to fix and try again`,
    openReports > 0 && `${count(openReports, "open report")} from students`,
  ].filter(Boolean);

  const top = problems.slice(0, 3);
  const checked = top.filter((p) => p.status === "checked").length;

  return [
    {
      id: "points",
      label: "Every syllabus point is checked by someone who didn’t write it, with nothing being changed and no open report",
      met: coverage.total > 0 && coverage.ready === coverage.total,
      // Two accounts, never a qualification: the site has no record of who teaches Physics.
      detail: `${coverage.ready} of ${coverage.total}. This counts accounts, not a Physics teacher’s sign-off`,
    },
    {
      id: "tasks",
      label: "Students can finish each task alone",
      met: enough && alone.every((n) => n >= NEEDED_ALONE),
      detail: enough ? alone.map((n, i) => `Task ${i + 1}: ${n} of ${first.length}`).join(". ") + "." : `${students.length} of ${FIRST_STUDENTS} students so far`,
    },
    {
      id: "serious",
      label: "Nothing serious is open",
      met: trouble.length === 0,
      detail: trouble.length ? trouble.join(" and ") : "None open",
    },
    {
      id: "top-problems",
      label: "The top three problems are fixed and tried again",
      // Something always goes wrong for five students, so an empty list means nobody has tried it, or nobody wrote it down.
      met: enough && top.length > 0 && checked === top.length,
      detail: top.length ? `${checked} of ${top.length} fixed and tried again` : "None recorded yet",
    },
  ];
}

export const isReady = (gates: readonly Gate[]) => gates.every((g) => g.met);
