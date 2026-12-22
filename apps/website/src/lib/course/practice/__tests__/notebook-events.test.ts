// Phase 7.5.6, audit A08: a due check, a delayed answer and a cleared idea, taken from the notebook.
import { describe, expect, it } from "vitest";
import { notebookEvents } from "../notebook-events";
import type { Notebook, NotebookAnswer, NotebookItem } from "../notebook-types";

const COURSE = "cambridge/physics/9702/2025-2027";
const answer = (question: string, kind: NotebookAnswer["kind"], day: string, correct: boolean, hint = false): NotebookAnswer => ({
  question,
  prompt: "<p>A long prompt that must never be in an event.</p>",
  mine: { text: "12.5 m" },
  correct,
  hint,
  kind,
  day,
  reply: "<p>Not quite. You used the gradient.</p>",
  explain: { title: "Area", href: "/learn/x#area" },
});
const item = (over: Partial<NotebookItem> = {}): NotebookItem => ({
  skill: "signed-area",
  title: "areas on velocity–time graphs",
  topicId: "2.1",
  section: { title: "Motion graphs", href: "/learn/x" },
  status: "due",
  due: "2026-12-22",
  missedOn: "2026-12-21",
  more: true,
  mixUp: "mixed up distance and displacement",
  explain: { title: "Area", href: "/learn/x" },
  ...over,
});
const book = (items: NotebookItem[], today = "2026-12-22"): Notebook => ({ today, items, evidence: { answered: 0, right: 0 } });
const events = (items: NotebookItem[], today?: string) => notebookEvents(COURSE, book(items, today));

describe("what the notebook says happened", () => {
  it("says an idea is due once its day has come, with a new question ready", () => {
    expect(events([item()])).toEqual([
      { event: "review_due", props: { course: COURSE, id: "signed-area:2026-12-22", skill: "signed-area", due: "2026-12-22", available: true } },
    ]);
    expect(events([item({ status: "later", due: "2026-12-23" })])).toEqual([]);
  });

  it("says when the idea is due and we have no new question, so that it is not held against the student", () => {
    expect(events([item({ status: "gap", more: false })])).toMatchObject([{ event: "review_due", props: { available: false } }]);
    // Run out, but not due yet.
    expect(events([item({ status: "gap", due: "2026-12-23" })])).toEqual([]);
  });

  it("says an idea was cleared, with the days it took", () => {
    expect(events([item({ status: "cleared", clearedOn: "2026-12-24", missedOn: "2026-12-21" })])).toEqual([
      {
        event: "mistake_cleared",
        props: { course: COURSE, id: "signed-area:2026-12-24", skill: "signed-area", missed: "2026-12-21", cleared: "2026-12-24", days: 3 },
      },
    ]);
  });

  it("classes each answer as the server did", () => {
    const answers = [
      answer("p21-shuttle", "delayed", "2026-12-22", true),
      answer("p21-robot", "retry", "2026-12-21", true),
      answer("p21-ball-slope", "first", "2026-12-21", false),
    ];
    const out = events([item({ status: "cleared", clearedOn: "2026-12-22", answers })]).filter((e) => e.event === "practice_answer_classed");
    expect(out.map((e) => e.props)).toMatchObject([
      { skill: "signed-area", kind: "delayed", outcome: "right", hint: false, on: "2026-12-22" },
      { kind: "retry", outcome: "right", on: "2026-12-21" },
      { kind: "first", outcome: "wrong", on: "2026-12-21" },
    ]);
    expect(new Set(out.map((e) => e.props.id)).size).toBe(3);
  });

  it("keeps a first answer and a repeat of the same question on the same day apart", () => {
    const answers = [answer("p21-robot", "repeat", "2026-12-21", true), answer("p21-robot", "first", "2026-12-21", false)];
    const ids = events([item({ status: "later", due: "2026-12-23", answers })]).map((e) => e.props.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("gives the same IDs every time the notebook is loaded", () => {
    const items = [item({ answers: [answer("p21-robot", "first", "2026-12-21", false)] }), item({ skill: "tangent", status: "cleared", clearedOn: "2026-12-22" })];
    expect(events(items)).toEqual(events(structuredClone(items)));
    // A newer answer arriving doesn't change the ID of an older one.
    const before = events(items).filter((e) => e.event === "practice_answer_classed").map((e) => e.props.id);
    const more = [item({ answers: [answer("p21-shuttle", "delayed", "2026-12-22", true), answer("p21-robot", "first", "2026-12-21", false)] })];
    expect(events(more).filter((e) => e.event === "practice_answer_classed").map((e) => e.props.id)).toContain(before[0]);
  });

  it("carries no answer, prompt, reply, title or mix-up, and no question's name", () => {
    const answers = [answer("p21-shuttle", "delayed", "2026-12-22", false, true)];
    const text = JSON.stringify(events([item({ answers }), item({ skill: "tangent", status: "cleared", clearedOn: "2026-12-22" })]));
    for (const secret of ["12.5", "prompt", "gradient", "velocity–time", "distance and displacement", "p21-shuttle", "/learn/"]) expect(text, secret).not.toContain(secret);
    for (const { props } of events([item({ answers })])) {
      for (const [key, value] of Object.entries(props)) {
        expect(["string", "number", "boolean"], key).toContain(typeof value);
        if (typeof value === "string") expect(value.length, `${key}: ${value}`).toBeLessThanOrEqual(40);
      }
    }
  });

  it("says nothing for an empty notebook", () => {
    expect(events([])).toEqual([]);
  });
});
