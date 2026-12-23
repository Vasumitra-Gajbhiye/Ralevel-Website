// Student-experience audit TRY-01: after two misses on one idea there was
// nothing smaller to try. One optional comparison is offered. It is never
// marked, counted or saved, and it never stands in the way of going on.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: async () => { throw new Error("No database in this suite"); } }));

import { seedCourse } from "@/lib/course/content/__tests__/helpers";
import { buildLive } from "@/lib/course/content/build";
import { seedItems } from "@/lib/course/content/seeds";
import { toHtml } from "@/lib/course/practice/html";
import { respondTo } from "@/lib/course/practice/bank";
import { addRetry, newSession, recordAttempt, type PracticeSession } from "@/lib/course/practice/session";
import type { Feedback } from "@/lib/course/practice/types";
import { questionBanks } from "@/lib/course/questions";
import type { ChoiceQuestion } from "@/lib/course/questions/types";
import { findEntry } from "@/lib/course/registry";
import SmallerStep, { offersSmaller } from "../SmallerStep";

const KEY = "cambridge/physics/9702/2025-2027" as const;
const entry = seedCourse(KEY);
const [bank] = entry.banks;
const trolley = bank.questions.find((q) => q.id === "p21-trolley-sign") as ChoiceQuestion;
const mark = (choice: string, over = bank) => {
  const result = respondTo(entry, { bank: over, question: trolley }, { answer: { choice }, submission: "s", seen: [], current: [] } as never, [over]);
  if (!result.valid) throw new Error("not marked");
  return result.feedback;
};
const item = (id: string, skill: string) => ({ ref: { id, revision: 1 }, section: "quantities", skill, seen: "new" as const });
const miss = (session: PracticeSession, id: string, correct = false) =>
  recordAttempt(session, id, { answer: { choice: "a" }, submission: `s-${id}`, feedback: { correct } }, 2000);
const start = newSession({ id: "set1", course: KEY, topics: ["2.1"] }, [item("q1", "acceleration-sign"), item("q2", "acceleration-sign"), item("q3", "tangent")], 1000);
const wrong = { correct: false, smaller: { prompt: "", choices: [] } } as Pick<Feedback, "correct" | "smaller">;
const at = (session: PracticeSession, id: string) => session.items.find((i) => i.ref.id === id)!;

describe("when a smaller step is offered", () => {
  it("waits for a second miss on the same idea, counting an extra question", () => {
    const once = miss(start, "q1");
    expect(offersSmaller(once, at(once, "q1"), wrong)).toBe(false);
    const extra = miss(addRetry(once, "q1", item("r1", "acceleration-sign")), "r1");
    expect(offersSmaller(extra, at(extra, "r1"), wrong)).toBe(true);
    // A miss on something else says nothing about this idea.
    const other = miss(once, "q3");
    expect(offersSmaller(other, at(other, "q3"), wrong)).toBe(false);
  });

  it("is never offered after a right answer, or where there is none", () => {
    const twice = miss(miss(start, "q1"), "q2");
    expect(offersSmaller(twice, at(twice, "q2"), wrong)).toBe(true);
    expect(offersSmaller(twice, at(twice, "q2"), { ...wrong, correct: true })).toBe(false);
    expect(offersSmaller(twice, at(twice, "q2"), { correct: false })).toBe(false);
  });
});

describe("what the server sends", () => {
  it("adds it to a miss on that skill only", () => {
    expect(mark("a").smaller?.choices).toHaveLength(3);
    expect(mark(trolley.answer)).not.toHaveProperty("smaller");
    expect(mark("a", { ...bank, smaller: {} })).not.toHaveProperty("smaller");
  });

  it("keeps an unapproved step out of everything but the local pilot", () => {
    const items = seedItems(KEY);
    const body = (state: { _id: string }, revision: number) => items.find((i) => i._id === state._id)!.revisions.find((r) => r.revision === revision)!.body;
    const live = (drafts: boolean, frames = questionBanks(KEY)) => buildLive(findEntry(KEY)!, frames, items, body, { drafts }).banks[0].smaller;
    expect(Object.keys(live(true)!)).toEqual(["acceleration-sign", "signed-area"]);
    expect(live(false)).toEqual({});
    const [frame] = questionBanks(KEY);
    const approved = { ...frame.smaller!["signed-area"], review: { ...frame.smaller!["signed-area"].review, status: "approved" } as never };
    expect(Object.keys(live(false, [{ ...frame, smaller: { ...frame.smaller, "signed-area": approved } }])!)).toEqual(["signed-area"]);
  });

  it("has a real skill, one right choice, a reply to each, and is marked as a draft", () => {
    const [frame] = questionBanks(KEY);
    for (const [skill, step] of Object.entries(frame.smaller!)) {
      expect(frame.skills.map((s) => s.id)).toContain(skill);
      expect(step.choices.filter((c) => c.right), skill).toHaveLength(1);
      expect(step.choices.every((c) => c.reply.length > 20), skill).toBe(true);
      expect(step.review.status, skill).toBe("unverified");
      for (const text of [step.prompt, ...step.choices.flatMap((c) => [c.md, c.reply])]) expect(toHtml(text)).not.toContain("katex-error");
    }
  });
});

describe("the step itself", () => {
  const html = renderToStaticMarkup(createElement(SmallerStep, { step: mark("a").smaller! }));

  it("is closed, says it doesn't count, and gives no answer away", () => {
    expect(html).toMatch(/^<details(?![^>]*open)/);
    expect(html).toContain("Optional. This isn’t marked or saved, and you can go on at any time.");
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(3);
    expect(html).not.toContain("so it slows down");
  });

  it("has nothing that could send, store or count a choice", () => {
    const source = readFileSync(join(process.cwd(), "src/components/practice/SmallerStep.tsx"), "utf8");
    expect(source).not.toMatch(/fetch|post\(|localStorage|sessionStorage|track\(|recordAttempt|practice\./);
  });
});
