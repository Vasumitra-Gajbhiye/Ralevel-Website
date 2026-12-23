// Student-experience audit FLOW-07: “Everything here was right” sat beside an
// idea that was still open, with no reason given. What a set changed is read
// from the notebook, grouped by what happened, each with its own day and reason.
import { describe, expect, it } from "vitest";
import type { Notebook, NotebookItem } from "../notebook-types";
import { setOutcome, stillOpen } from "../outcome";
import { addRetry, newSession, recordAttempt, withdraw, type PracticeSession } from "../session";

const TODAY = "2026-12-23";
const idea = (skill: string, over: Partial<NotebookItem> = {}): NotebookItem => ({
  skill,
  title: `the ${skill} idea`,
  topicId: "2.1",
  section: { title: "Motion graphs", href: "/learn/x#motion-graphs" },
  status: "later",
  due: "2026-12-24",
  missedOn: TODAY,
  more: true,
  explain: { title: "About it", href: `/learn/x#${skill}` },
  ...over,
});
const notebook = (items: NotebookItem[]): Notebook => ({ today: TODAY, items, evidence: { answered: items.length, right: 0 } });
type Row = { id: string; skill: string; right?: boolean; hint?: boolean; review?: true; answered?: boolean };
const item = ({ id, skill, review }: Row) => ({ ref: { id, revision: 1 }, section: "motion-graphs", skill, seen: "new" as const, ...(review && { review }) });
const mark = (session: PracticeSession, { id, right = true }: Row) =>
  recordAttempt(session, id, { answer: { choice: "a" }, submission: `s-${id}`, feedback: { correct: right } }, 2000);
const set = (rows: Row[]) => {
  let session = newSession({ id: "set1", course: "cambridge/physics/9702/2025-2027", topics: ["2.1"] }, rows.map(item), 1000);
  for (const row of rows) if (row.answered !== false) session = mark(session, row);
  return session;
};
const said = (lines: ReturnType<typeof setOutcome>) => lines.map((line) => `${line.kind}: ${line.label}: ${line.items.map((i) => i.skill).join(",")}`);

describe("what a set changed", () => {
  it("clears one idea and explains the other, after one right without the hint and one right with it", () => {
    const session = set([
      { id: "q1", skill: "sign", review: true },
      { id: "q2", skill: "area", review: true, hint: true },
    ]);
    const lines = setOutcome(
      notebook([idea("sign", { status: "cleared", clearedOn: TODAY, missedOn: "2026-12-22" }), idea("area", { hinted: true, missedOn: "2026-12-22" })]),
      session,
    );
    expect(said(lines)).toEqual(["cleared: Cleared: sign", "hinted: New question tomorrow: area"]);
    expect(lines[1].why).toBe("Right with the hint open. A right answer without the hint is what clears it.");
    expect(stillOpen(lines)).toBe(1);
  });

  it("gives each idea its own day", () => {
    const session = set([
      { id: "q1", skill: "sign", right: false },
      { id: "q2", skill: "area", right: false },
    ]);
    const lines = setOutcome(notebook([idea("sign"), idea("area", { due: "2026-12-26" })]), session);
    expect(said(lines)).toEqual(["later: New question tomorrow: sign", "later: New question in 3 days: area"]);
    expect(lines[0].why).toBe("A day’s gap shows what you’ve remembered.");
  });

  it("says an extra question right after a miss is practice, never a clearance", () => {
    let session = set([{ id: "q1", skill: "sign", right: false }]);
    session = mark(addRetry(session, "q1", item({ id: "r1", skill: "sign" })), { id: "r1", skill: "sign" });
    const [line] = setOutcome(notebook([idea("sign")]), session);
    expect(line.kind).toBe("later");
    expect(line.why).toContain("An extra question straight after a miss is practice.");
    expect(stillOpen([line])).toBe(1);
  });

  it("never offers a new question when only repeats are left", () => {
    const session = set([{ id: "q1", skill: "sign", right: false }]);
    const [line] = setOutcome(notebook([idea("sign", { status: "gap", more: false })]), session);
    expect(line).toMatchObject({ kind: "gap", label: "No new question yet" });
    expect(line.why).toBe("You’ve answered every question we have on this. It stays on your list, and nothing counts against you.");
    expect(line.label + line.why).not.toMatch(/tomorrow|ready/);
  });

  it("says a check is ready now when the set only repeated it", () => {
    const session = set([{ id: "q1", skill: "sign" }]);
    const [line] = setOutcome(notebook([idea("sign", { status: "due", due: TODAY, missedOn: "2026-12-20" })]), session);
    expect(line).toMatchObject({ kind: "ready", label: "New question ready now" });
  });

  it("leaves out skipped and withdrawn questions, and ideas the set never touched", () => {
    let session = set([
      { id: "q1", skill: "sign", right: false },
      { id: "q2", skill: "area", answered: false },
      { id: "q3", skill: "units", right: false },
    ]);
    session = withdraw(session, ["q3"]);
    const lines = setOutcome(notebook([idea("sign"), idea("area"), idea("units"), idea("tangent")]), session);
    expect(said(lines)).toEqual(["later: New question tomorrow: sign"]);
  });

  it("doesn't call an idea cleared unless this set held its check, today", () => {
    const first = set([{ id: "q1", skill: "sign" }]);
    const cleared = idea("sign", { status: "cleared", clearedOn: TODAY });
    expect(setOutcome(notebook([cleared]), first)).toEqual([]);
    const check = set([{ id: "q1", skill: "sign", review: true }]);
    expect(setOutcome(notebook([{ ...cleared, clearedOn: "2026-12-20" }]), check)).toEqual([]);
    expect(said(setOutcome(notebook([cleared]), check))).toEqual(["cleared: Cleared: sign"]);
  });

  it("orders a mixed set: cleared, back later, ready now, nothing new", () => {
    const session = set([
      { id: "q1", skill: "a", review: true },
      { id: "q2", skill: "b", right: false },
      { id: "q3", skill: "c", review: true, hint: true },
      { id: "q4", skill: "d", right: false },
      { id: "q5", skill: "e" },
    ]);
    const lines = setOutcome(
      notebook([
        idea("d", { status: "gap" }),
        idea("e", { status: "due", due: TODAY }),
        idea("b"),
        idea("c", { hinted: true }),
        idea("a", { status: "cleared", clearedOn: TODAY }),
      ]),
      session,
    );
    expect(lines.map((line) => line.kind)).toEqual(["cleared", "hinted", "later", "ready", "gap"]);
    expect(stillOpen(lines)).toBe(4);
    expect(setOutcome(notebook([]), session)).toEqual([]);
  });
});
