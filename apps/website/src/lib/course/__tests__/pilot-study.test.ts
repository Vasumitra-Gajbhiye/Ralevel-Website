import { describe, expect, it, vi } from "vitest";
import { ContentError } from "../content/errors";
import type { Actor } from "../content/workflow";
import {
  emptyStudy,
  isReady,
  pilotActionSchema,
  pilotGates,
  type GateInput,
  type Outcome,
  type Problem,
  type ProblemStatus,
  type Student,
  type StudyDoc,
} from "../pilot-study";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: async () => undefined }));

const KEY = "cambridge/physics/9702/2025-2027";
const done = { ready: 9, total: 9 };
const result = (outcome: Outcome) => ({ outcome, note: "" });

const student = (number: number, outcomes: [Outcome, Outcome, Outcome] = ["alone", "alone", "alone"]): Student => ({
  number,
  device: "phone",
  tasks: [result(outcomes[0]), result(outcomes[1]), result(outcomes[2])],
  remove: "",
  at: "2026-12-22T10:00:00.000Z",
});
const problem = (n: number, status: ProblemStatus = "checked", serious = false): Problem => ({ id: `p${n}`, title: `Problem ${n}`, serious, status, at: "2026-12-22T10:00:00.000Z" });
const five = () => [1, 2, 3, 4, 5].map((n) => student(n));

const gates = (over: Partial<GateInput> & { students?: Student[]; problems?: Problem[] } = {}) => {
  const { students = five(), problems = [problem(1)], coverage = done, openReports = 0 } = over;
  const all = pilotGates({ coverage, openReports, study: { students, problems } });
  return Object.fromEntries(all.map((g) => [g.id, g]));
};

describe("every syllabus point is approved", () => {
  it("needs every point", () => {
    expect(gates().points).toMatchObject({ met: true, detail: "9 of 9. This counts accounts, not a Physics teacher’s sign-off" });
    expect(gates({ coverage: { ready: 8, total: 9 } }).points).toMatchObject({ met: false, detail: "8 of 9. This counts accounts, not a Physics teacher’s sign-off" });
    expect(gates({ coverage: { ready: 0, total: 9 } }).points.detail).toBe("0 of 9. This counts accounts, not a Physics teacher’s sign-off");
  });

  it("is not met when there are no points at all", () => {
    expect(gates({ coverage: { ready: 0, total: 0 } }).points.met).toBe(false);
  });
});

describe("students can finish each task alone", () => {
  it("is met with four of five on every task", () => {
    const students = [student(1), student(2), student(3), student(4), student(5, ["helped", "helped", "helped"])];
    expect(gates({ students }).tasks).toMatchObject({ met: true, detail: "Task 1: 4 of 5. Task 2: 4 of 5. Task 3: 4 of 5." });
  });

  it("is not met when one task has only three of five", () => {
    const students = [student(1), student(2), student(3), student(4, ["alone", "alone", "stopped"]), student(5, ["alone", "alone", "helped"])];
    expect(gates({ students }).tasks).toMatchObject({ met: false, detail: "Task 1: 5 of 5. Task 2: 5 of 5. Task 3: 3 of 5." });
  });

  it("waits for five students and says how many there are", () => {
    expect(gates({ students: [] }).tasks).toMatchObject({ met: false, detail: "0 of 5 students so far" });
    expect(gates({ students: five().slice(0, 4) }).tasks).toMatchObject({ met: false, detail: "4 of 5 students so far" });
    expect(gates({ students: five().slice(0, 2) }).tasks.detail).toBe("2 of 5 students so far");
  });

  it("doesn’t count a task that wasn’t tried", () => {
    const students = [student(1), student(2), student(3), student(4, ["alone", "alone", "not_tried"]), student(5, ["alone", "alone", "not_tried"])];
    expect(gates({ students }).tasks).toMatchObject({ met: false, detail: expect.stringContaining("Task 3: 3 of 5") });
  });

  it("looks at the first five by number and ignores the sixth", () => {
    const failing: [Outcome, Outcome, Outcome] = ["stopped", "stopped", "stopped"];
    const students = [student(1, failing), student(2, failing), student(3), student(4), student(5), student(6), student(7)];
    expect(gates({ students }).tasks.met).toBe(false);
    // Good late students can’t make up for the first five.
    const late = [student(6), student(7), ...[1, 2, 3, 4, 5].map((n) => student(n, n > 2 ? ["alone", "alone", "alone"] : failing))];
    expect(gates({ students: late }).tasks).toMatchObject({ met: false, detail: "Task 1: 3 of 5. Task 2: 3 of 5. Task 3: 3 of 5." });
    // And a bad sixth student can’t spoil them.
    expect(gates({ students: [...five(), student(6, ["stopped", "stopped", "stopped"])] }).tasks.met).toBe(true);
  });

  it("goes by number, not by the order they are listed", () => {
    const students = [student(6, ["stopped", "stopped", "stopped"]), ...five().reverse()];
    expect(gates({ students }).tasks.met).toBe(true);
  });

  it("moves the sixth student into the first five when one is removed", () => {
    const bad = student(2, ["stopped", "stopped", "stopped"]);
    const students = [student(1), bad, student(3), student(4), student(5, ["helped", "helped", "helped"]), student(6)];
    expect(gates({ students }).tasks.met).toBe(false);
    expect(gates({ students: students.filter((s) => s !== bad) }).tasks.met).toBe(true);
    // A removed number leaves a gap but nothing else changes.
    expect(gates({ students: students.filter((s) => s.number !== 1 && s.number !== 2) }).tasks.detail).toBe("4 of 5 students so far");
  });
});

describe("nothing serious is open", () => {
  it("is met with no serious problem and no open reports", () => {
    expect(gates({ problems: [problem(1, "open")] }).serious).toMatchObject({ met: true, detail: "None open" });
  });

  it("is not met while a serious problem is fixed but not tried again", () => {
    expect(gates({ problems: [problem(1, "checked"), problem(2, "fixed", true)] }).serious).toMatchObject({
      met: false,
      detail: "1 serious problem still to fix and try again",
    });
    expect(gates({ problems: [problem(1, "open", true)] }).serious.met).toBe(false);
    expect(gates({ problems: [problem(1, "checked", true)] }).serious.met).toBe(true);
  });

  it("is not met while a student’s report is open", () => {
    expect(gates({ openReports: 1 }).serious).toMatchObject({ met: false, detail: "1 open report from students" });
    expect(gates({ openReports: 2, problems: [problem(1, "open", true), problem(2, "open", true)] }).serious.detail).toBe(
      "2 serious problems still to fix and try again and 2 open reports from students",
    );
  });
});

describe("the top three problems are fixed and tried again", () => {
  it("needs the first three, not the rest", () => {
    const problems = [problem(1), problem(2), problem(3), problem(4, "open")];
    expect(gates({ problems })["top-problems"]).toMatchObject({ met: true, detail: "3 of 3 fixed and tried again" });
  });

  it("is not met when one of the top three is only fixed", () => {
    const problems = [problem(1), problem(2, "fixed"), problem(3)];
    expect(gates({ problems })["top-problems"]).toMatchObject({ met: false, detail: "2 of 3 fixed and tried again" });
  });

  it("follows the order staff put them in", () => {
    const problems = [problem(1), problem(2), problem(3, "open"), problem(4)];
    expect(gates({ problems })["top-problems"].met).toBe(false);
    expect(gates({ problems: [problems[0], problems[1], problems[3], problems[2]] })["top-problems"].met).toBe(true);
  });

  it("accepts fewer than three once there is at least one", () => {
    expect(gates({ problems: [problem(1)] })["top-problems"]).toMatchObject({ met: true, detail: "1 of 1 fixed and tried again" });
  });

  it("needs five students, and something they found", () => {
    expect(gates({ problems: [] })["top-problems"]).toMatchObject({ met: false, detail: "None recorded yet" });
    expect(gates({ students: five().slice(0, 4), problems: [problem(1)] })["top-problems"].met).toBe(false);
  });
});

describe("ready to grow", () => {
  it("needs every gate", () => {
    expect(isReady(pilotGates({ coverage: done, openReports: 0, study: { students: five(), problems: [problem(1)] } }))).toBe(true);
    expect(isReady(pilotGates({ coverage: { ready: 0, total: 0 }, openReports: 0, study: { students: five(), problems: [problem(1)] } }))).toBe(false);
    expect(isReady(pilotGates({ coverage: done, openReports: 0, study: { students: [], problems: [] } }))).toBe(false);
  });

  it("is never ready for an empty pilot", () => {
    expect(pilotGates({ coverage: { ready: 0, total: 9 }, openReports: 0, study: emptyStudy() }).filter((g) => g.met).map((g) => g.id)).toEqual(["serious"]);
  });
});

describe("what staff can send", () => {
  const student = { course: KEY, version: 0, action: "add_student", device: "phone", tasks: [{ outcome: "alone" }, { outcome: "helped", note: " Lost the graph " }, { outcome: "not_tried" }] };

  it("takes a student and trims notes", () => {
    const parsed = pilotActionSchema.parse(student);
    expect(parsed).toMatchObject({ remove: "", tasks: [{ note: "" }, { note: "Lost the graph" }, { note: "" }] });
  });

  it("needs three results and known words", () => {
    expect(pilotActionSchema.safeParse({ ...student, tasks: student.tasks.slice(0, 2) }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ ...student, device: "tablet" }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ ...student, tasks: [{ outcome: "alone" }, { outcome: "great" }, { outcome: "alone" }] }).success).toBe(false);
  });

  it("limits every note", () => {
    const long = "x".repeat(301);
    expect(pilotActionSchema.safeParse({ ...student, remove: long }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ ...student, tasks: [{ outcome: "alone", note: long }, ...student.tasks.slice(1)] }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ ...student, remove: "x".repeat(300) }).success).toBe(true);
    expect(pilotActionSchema.safeParse({ course: KEY, version: 0, action: "add_problem", title: "x".repeat(161), serious: false }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ course: KEY, version: 0, action: "decide", decision: "wait", note: "x".repeat(501) }).success).toBe(false);
  });

  it("keeps names and ages out by refusing fields it doesn’t know", () => {
    expect(pilotActionSchema.safeParse({ ...student, name: "Sam" }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ ...student, age: 17 }).success).toBe(false);
  });

  it("needs a title and a reason", () => {
    expect(pilotActionSchema.safeParse({ course: KEY, version: 0, action: "add_problem", title: "  ", serious: false }).success).toBe(false);
    expect(pilotActionSchema.safeParse({ course: KEY, version: 0, action: "decide", decision: "wait", note: " " }).success).toBe(false);
  });
});

describe("applying an action", () => {
  const reviewer: Actor = { userId: "r", name: "Rae", canReview: true, origin: "person" };
  const writer: Actor = { ...reviewer, userId: "w", name: "Wes", canReview: false };
  const now = new Date("2026-12-22T09:00:00Z");
  const tasks = [result("alone"), result("alone"), result("not_tried")] as Student["tasks"];
  const add = { course: KEY, version: 0, action: "add_student", device: "laptop", tasks, remove: "" } as const;
  let apply: typeof import("../pilot-study-server").applyAction;
  const ok = { coverage: done, openReports: 0 };

  const run = async (doc: StudyDoc, input: Parameters<typeof apply>[1], who = reviewer, readiness: Parameters<typeof apply>[3] = null) => {
    apply ??= (await import("../pilot-study-server")).applyAction;
    return apply(doc, input, who, readiness, now);
  };

  it("gives every student a new number, even after one is removed", async () => {
    let doc = await run(emptyStudy(), add);
    doc = await run(doc, add);
    expect(doc.students.map((s) => s.number)).toEqual([1, 2]);
    doc = await run(doc, { course: KEY, version: 0, action: "remove_student", number: 2 });
    doc = await run(doc, add);
    expect(doc.students.map((s) => s.number)).toEqual([1, 3]);
    expect(doc.lastStudent).toBe(3);
  });

  it("edits a student without changing the number or the day", async () => {
    const doc = await run(emptyStudy(), add);
    const later = await run(doc, { ...add, action: "edit_student", number: 1, tasks: [result("alone"), result("alone"), result("helped")] });
    expect(later.students[0]).toMatchObject({ number: 1, at: now.toISOString(), tasks: [{ outcome: "alone" }, { outcome: "alone" }, { outcome: "helped" }] });
    await expect(run(doc, { ...add, action: "edit_student", number: 9 })).rejects.toMatchObject({ status: 404 });
  });

  it("adds problems at the end and moves one up", async () => {
    let doc = emptyStudy();
    for (const title of ["a", "b", "c"]) doc = await run(doc, { course: KEY, version: 0, action: "add_problem", title, serious: false });
    expect(doc.problems.map((p) => [p.title, p.status])).toEqual([["a", "open"], ["b", "open"], ["c", "open"]]);
    const c = doc.problems[2].id;
    doc = await run(doc, { course: KEY, version: 0, action: "move_problem_up", id: c });
    expect(doc.problems.map((p) => p.title)).toEqual(["a", "c", "b"]);
    doc = await run(doc, { course: KEY, version: 0, action: "move_problem_up", id: doc.problems[0].id });
    expect(doc.problems.map((p) => p.title)).toEqual(["a", "c", "b"]);
    doc = await run(doc, { course: KEY, version: 0, action: "set_problem_status", id: c, status: "checked" });
    expect(doc.problems[1].status).toBe("checked");
    doc = await run(doc, { course: KEY, version: 0, action: "remove_problem", id: c });
    expect(doc.problems.map((p) => p.title)).toEqual(["a", "b"]);
  });

  it("only lets a reviewer decide", async () => {
    const decide = { course: KEY, version: 0, action: "decide", decision: "wait", note: "More students first" } as const;
    await expect(run(emptyStudy(), decide, writer)).rejects.toMatchObject({ status: 403 });
    const doc = await run(emptyStudy(), decide);
    expect(doc.decision).toEqual({ decision: "wait", note: "More students first", by: { userId: "r", name: "Rae" }, at: now.toISOString() });
  });

  it("refuses to grow until every check is met, and says which are not", async () => {
    const grow = { course: KEY, version: 0, action: "decide", decision: "grow", note: "Go" } as const;
    const error = await run(emptyStudy(), grow, reviewer, ok).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentError);
    expect(error).toMatchObject({ status: 422, code: "problems" });
    expect((error as ContentError).problems).toEqual(["Students can finish each task alone: 0 of 5 students so far", "The top three problems are fixed and tried again: None recorded yet"]);
    const short = await run(emptyStudy(), grow, reviewer, { coverage: { ready: 3, total: 9 }, openReports: 1 }).catch((e: unknown) => e);
    expect((short as ContentError).problems).toEqual([
      "Every syllabus point is checked by someone who didn’t write it, with nothing being changed and no open report: 3 of 9. This counts accounts, not a Physics teacher’s sign-off",
      "Students can finish each task alone: 0 of 5 students so far",
      "Nothing serious is open: 1 open report from students",
      "The top three problems are fixed and tried again: None recorded yet",
    ]);
    // With no numbers to go on, nothing is ready.
    await expect(run({ ...emptyStudy(), students: five(), problems: [problem(1)] }, grow)).rejects.toMatchObject({ status: 422 });
    const ready = await run({ ...emptyStudy(), students: five(), problems: [problem(1)] }, grow, reviewer, ok);
    expect(ready.decision?.decision).toBe("grow");
  });

  it("stops one record growing without limit", async () => {
    const doc = { ...emptyStudy(), students: Array.from({ length: 60 }, (_, i) => student(i + 1)), lastStudent: 60 };
    await expect(run(doc, add)).rejects.toMatchObject({ status: 422 });
  });
});
