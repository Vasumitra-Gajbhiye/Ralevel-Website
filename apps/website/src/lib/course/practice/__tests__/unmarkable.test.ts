import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { questionBanks } from "../../questions";
import { grade } from "../grade";
import { newSession, recordAttempt, saveDraft, startSubmission } from "../session";
import type { AnswerInput } from "../types";
import { unmarkable } from "../unmarkable";

const { questions } = questionBanks("cambridge/physics/9702/2025-2027")[0];
const numbers = questions.flatMap((q) => (q.format === "number" ? [q] : []));
const choices = questions.flatMap((q) => (q.format === "choice" ? [q] : []));

describe("what can't be marked is decided the same way in the browser and on the server", () => {
  const typed: AnswerInput[] = [
    {},
    { text: "" },
    { text: "abc" },
    { text: "abc", unit: "m" },
    { text: "2.00" },
    { text: "2.00", unit: "" },
    { text: "2.00", unit: "furlongs" },
    { text: "2.00 m", unit: "s" },
    { text: "1,5", unit: "m" },
    { text: "2..0", unit: "m" },
    { text: "two", unit: "m/s" },
    { text: "−", unit: "m/s2" },
    { text: "2.00", unit: "m" },
    { text: "2.00", unit: "s" },
    { text: "2.00", unit: "m/s" },
    { text: "2.00", unit: "m/s2" },
    { text: "2.00 m/s" },
    { text: "3e2", unit: "km" },
  ];

  it("every numeric revision, for every kind of typing", () => {
    let refused = 0;
    for (const q of numbers) {
      for (const input of typed) {
        const local = unmarkable({ format: "number", units: q.units }, input);
        const marked = grade(q, input);
        if (local) {
          refused++;
          expect(marked, `${q.id} r${q.revision} ${JSON.stringify(input)}`).toEqual({ valid: false, ...local });
        } else if (!marked.valid) {
          // The one thing only the server knows: how many figures the answer needs.
          expect(marked.message, `${q.id} ${JSON.stringify(input)}`).toMatch(/significant figures/);
        }
      }
    }
    expect(refused).toBeGreaterThan(numbers.length * 8);
  });

  it("every multiple-choice revision", () => {
    for (const q of choices) {
      const asked = { format: "choice" as const, choices: q.choices.map(({ id }) => ({ id })) };
      for (const input of [{}, { choice: "" }, { choice: "nothing-like-this" }, { text: "a" }] satisfies AnswerInput[]) {
        const local = unmarkable(asked, input);
        expect(local, q.id).not.toBeNull();
        expect(grade(q, input)).toEqual({ valid: false, ...local });
      }
      for (const { id } of q.choices) {
        expect(unmarkable(asked, { choice: id })).toBeNull();
        expect(grade(q, { choice: id }).valid).toBe(true);
      }
    }
  });

  it("names the field to go back to", () => {
    const asked = { format: "number" as const, units: ["m", "m/s"] as const };
    expect(unmarkable(asked, { text: "abc", unit: "m" })).toMatchObject({ field: "text" });
    expect(unmarkable(asked, { text: "2.00" })).toEqual({ field: "unit", message: "Choose a unit too." });
    expect(unmarkable(asked, { text: "2.00", unit: "s" })).toMatchObject({ field: "unit" });
    expect(unmarkable(asked, { text: "2.00", unit: "m" })).toBeNull();
    expect(unmarkable(asked, { text: "2.00 m/s" })).toBeNull();
  });

  it("asks for fewer figures before sending more than the marker supports, so no attempt is used", () => {
    const asked = { format: "number" as const, units: ["m", "m/s"] as const };
    const tooLong = { field: "text", message: "Give no more than 10 significant figures." };
    expect(unmarkable(asked, { text: "17.320508076", unit: "m/s" })).toEqual(tooLong);
    expect(unmarkable(asked, { text: "5.0000000000", unit: "m" })).toEqual(tooLong);
    expect(unmarkable(asked, { text: "12345678901", unit: "m" })).toEqual(tooLong);
    // Ten is fine, and leading zeros and a zero value count for nothing.
    expect(unmarkable(asked, { text: "17.32050808", unit: "m/s" })).toBeNull();
    expect(unmarkable(asked, { text: "0.0000000000012", unit: "m" })).toBeNull();
    expect(unmarkable(asked, { text: "0.000000000000", unit: "m" })).toBeNull();
  });
});

// Audit finding A20: a number is rejected, corrected and a unit chosen.
describe("a rejected number, then the correction", () => {
  const q = numbers[0];
  const start = () =>
    newSession({ id: "set", course: "c", topics: [q.topicId] }, [{ ref: { id: q.id, revision: q.revision }, section: "equations", skill: q.skill, seen: "new" }], 0);
  const item = (s: ReturnType<typeof start>) => s.items[0];

  it("keeps each edit in order and counts nothing", () => {
    let s = saveDraft(start(), q.id, { text: "abc" });
    expect(unmarkable({ format: "number", units: q.units }, item(s).draft!)).not.toBeNull();
    s = saveDraft(s, q.id, { text: "2.00" });
    s = saveDraft(s, q.id, { text: "2.00", unit: q.units[0] });
    expect(item(s).draft).toEqual({ text: "2.00", unit: q.units[0] });
    expect(item(s).attempt).toBeUndefined();
    expect(item(s).submission).toBeUndefined();
    // Stored and read back, as a reload does.
    expect(item(JSON.parse(JSON.stringify(s))).draft).toEqual({ text: "2.00", unit: q.units[0] });
  });

  it("sending the same answer again repeats one submission, and it is marked once", () => {
    const answer = { text: "2.00", unit: q.units[0] };
    let s = startSubmission(saveDraft(start(), q.id, answer), q.id, "first");
    // The connection failed twice. Nothing about the answer changed.
    s = startSubmission(s, q.id, "second");
    s = startSubmission(s, q.id, "third");
    expect(item(s).submission).toBe("first");
    expect(item(s).draft).toEqual(answer);
    const feedback = { correct: true } as never;
    s = recordAttempt(s, q.id, { answer, submission: "first", feedback }, 1);
    const again = recordAttempt(s, q.id, { answer, submission: "first", feedback }, 2);
    expect(item(again).attempt).toEqual(item(s).attempt);
    expect(again.items.filter((i) => i.attempt)).toHaveLength(1);
  });

  it("a changed answer is a new submission", () => {
    let s = startSubmission(saveDraft(start(), q.id, { text: "2.0", unit: q.units[0] }), q.id, "first");
    s = saveDraft(s, q.id, { text: "2.00", unit: q.units[0] });
    expect(item(s).submission).toBeUndefined();
    expect(item(startSubmission(s, q.id, "second")).submission).toBe("second");
  });
});
