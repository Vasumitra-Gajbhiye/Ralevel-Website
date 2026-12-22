// The marking contract for typed numbers, on the questions students are served.
// The first table is the audit's A01: five wrong answers that were marked right.
import { describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import type { NumberQuestion, Question } from "../../questions/types";
import { grade } from "../grade";
import { UNITS, type UnitId } from "../units";

vi.mock("server-only", () => ({}));

const COURSE = "cambridge/physics/9702/2025-2027";
const [bank] = questionBanks(COURSE);

/** The revision a new set would use. */
const current = (id: string): NumberQuestion => {
  const q = bank.questions.filter((x) => x.id === `p21-${id}`).sort((a, b) => b.revision - a.revision)[0];
  if (!q || q.format !== "number") throw new Error(`No number question ${id}`);
  return q;
};
const numbers = [...new Set(bank.questions.filter((q) => q.format === "number").map((q) => q.id.replace("p21-", "")))].map(current);
const mark = (q: Question, text: string, unit?: UnitId) => grade(q, { text, unit: unit ?? (q as NumberQuestion).answer.unit });
const right = (q: Question, text: string, unit?: UnitId) => expect(mark(q, text, unit), `${q.id} r${q.revision}: ${text} ${unit ?? ""}`).toMatchObject({ valid: true, correct: true });
const wrong = (q: Question, text: string, unit?: UnitId) => expect(mark(q, text, unit), `${q.id} r${q.revision}: ${text} ${unit ?? ""}`).toMatchObject({ valid: true, correct: false });

describe("the audit's probes (A01)", () => {
  const table: [string, string[], string[]][] = [
    ["cyclist-brakes", ["20", "20.25"], ["20.55"]],
    ["kicked-ball", ["17", "17.3", "17.32"], ["17.66"]],
    ["bench", ["1.01", "1.010"], ["1.014"]],
    ["return-time", ["14.7", "14.715"], ["14.76"]],
    ["cyclist", ["5", "5.0", "5e0"], ["5.05"]],
    ["stone-later", ["−4.62", "-4.6"], ["+4.62", "4.62"]],
  ];
  it.each(table)("%s", (id, accept, reject) => {
    const q = current(id);
    for (const text of accept) right(q, text);
    for (const text of reject) wrong(q, text);
  });
});

describe("every number question students are served", () => {
  it("there are 22, each marked by the contract and never by a blanket range", () => {
    expect(numbers).toHaveLength(22);
    for (const q of numbers) {
      expect(q.answer.marking, q.id).toBeDefined();
      expect(q.answer.tolerance, q.id).toBeUndefined();
      // A measured range has to say why.
      if (q.answer.marking?.rule === "measured") expect(q.answer.marking.reason.length, q.id).toBeGreaterThan(20);
    }
  });

  /** The value to one significant figure, written so that no zero can be read as a second one. */
  const oneFigure = (value: number) => value.toExponential(0);
  const exact = numbers.filter((q) => q.answer.marking?.rule === "exact");

  it("accepts the unrounded value and every correct rounding down to the fewest figures asked for", () => {
    for (const q of exact) {
      const { value, figures = 2 } = q.answer;
      // Ten figures is the most the rule supports. More is not marked, and no attempt is used.
      right(q, value.toPrecision(10));
      expect(mark(q, value.toPrecision(11)), `${q.id}: 11 figures`).toMatchObject({ valid: false, field: "text", message: "Give no more than 10 significant figures." });
      for (let n = Math.max(figures, 2); n <= 6; n++) {
        const text = value.toPrecision(n);
        // toPrecision can switch to exponent form, which is also a way to write it.
        right(q, text);
      }
    }
  });

  it("rejects a value two units out in the last place a student would give", () => {
    // One unit out can be right at an exact tie, as 20.2 is for 20.25. Two never can.
    for (const q of exact) {
      const { value, figures = 2 } = q.answer;
      const shown = Math.max(figures, 2) + 1;
      const place = Math.floor(Math.log10(Math.abs(value))) - shown + 1;
      for (const step of [2, -2]) {
        const off = Number(value.toPrecision(shown)) + step * 10 ** place;
        wrong(q, off.toFixed(Math.max(0, -place)));
      }
    }
  });

  it("rejects a tiny perturbation written to more places than the exact value has", () => {
    for (const q of exact) {
      const { value } = q.answer;
      const place = Math.floor(Math.log10(Math.abs(value))) - 5;
      wrong(q, (Number(value.toPrecision(5)) + 3 * 10 ** place).toFixed(Math.max(0, -place)));
    }
  });

  it("rejects a rounding that keeps only one significant figure, unless that is the exact value", () => {
    for (const q of exact) {
      const one = oneFigure(q.answer.value);
      const isExact = Math.abs(Number(one) - q.answer.value) < 1e-9;
      const result = mark(q, one);
      if (isExact) expect(result, q.id).toMatchObject({ valid: true, correct: true });
      else if (result.valid) expect(result.correct, `${q.id}: ${one}`).toBe(false);
      // Otherwise the question asks for more figures, and says so before marking.
      else expect(result.message, q.id).toMatch(/significant figures/);
    }
  });

  it("marks the sign: the opposite value is never right", () => {
    for (const q of numbers) {
      if (q.answer.value === 0) continue;
      const text = (-q.answer.value).toPrecision(6);
      expect(mark(q, text), `${q.id}: ${text}`).toMatchObject({ valid: true, correct: false });
      expect(mark(q, text.replace("-", "−")), `${q.id}: ${text} with a typed minus sign`).toMatchObject({ valid: true, correct: false });
    }
  });

  it("reads a typed minus sign, a plus sign and scientific notation as the same number", () => {
    for (const q of numbers) {
      const { value } = q.answer;
      const plain = value.toPrecision(8);
      const forms = [value.toExponential(7), value.toExponential(7).replace("e", " x 10^").replace("+", ""), value < 0 ? plain.replace("-", "−") : `+${plain}`];
      for (const text of forms) right(q, text);
    }
  });

  it("gives the same mark in every other unit of the same kind that the question offers", () => {
    let tried = 0;
    for (const q of exact) {
      const own = UNITS[q.answer.unit];
      for (const unit of q.units.filter((u) => u !== q.answer.unit && UNITS[u].dimension === own.dimension)) {
        const factor = own.si / UNITS[unit].si;
        right(q, (q.answer.value * factor).toPrecision(10), unit);
        // The right number left in the wrong unit is not right.
        if (Math.abs(factor - 1) > 1e-9) wrong(q, q.answer.value.toPrecision(10), unit);
        tried += 1;
      }
    }
    expect(tried).toBeGreaterThan(0);
  });

  it("works out the precision in the unit the student typed, not the one the answer is kept in", () => {
    const q = current("train-distance"); // 900 m
    right(q, "0.9", "km");
    right(q, "0.90", "km");
    right(q, "0.900", "km");
    wrong(q, "0.91", "km");
    wrong(q, "0.905", "km");
    // 1 km keeps no figure of 0.9 km.
    wrong(q, "1", "km");
    right(q, "900", "m");
    right(q, "9.0e2", "m");
    wrong(q, "905", "m");
    wrong(q, "895", "m");
  });

  it("never marks a unit of another kind right, whatever the number", () => {
    for (const q of numbers) {
      for (const unit of q.units.filter((u) => UNITS[u].dimension !== UNITS[q.answer.unit].dimension)) {
        expect(mark(q, q.answer.value.toPrecision(8), unit), `${q.id} in ${unit}`).toMatchObject({ valid: true, correct: false });
      }
    }
  });

  it("can't be marked from a blank, words, two numbers or a unit that contradicts the one chosen", () => {
    for (const q of numbers) {
      for (const text of ["", "   ", "abc", "1 2", "1,5", "five"]) {
        expect(mark(q, text), `${q.id}: "${text}"`).toMatchObject({ valid: false, field: "text" });
      }
      const other = q.units.find((u) => u !== q.answer.unit)!;
      expect(grade(q, { text: `${q.answer.value.toPrecision(6)} ${UNITS[other].typed[0]}`, unit: q.answer.unit }), q.id).toMatchObject({ valid: false, field: "unit" });
      expect(grade(q, { text: q.answer.value.toPrecision(6) }), q.id).toMatchObject({ valid: false, field: "unit" });
    }
  });

  it("marks zero as wrong, and never as too imprecise", () => {
    for (const q of numbers) {
      const slipAtZero = q.slips.some((s) => s.value === 0);
      const result = mark(q, "0");
      expect(result, q.id).toMatchObject({ valid: true, correct: false });
      if (slipAtZero) expect(result, q.id).toHaveProperty("misconception");
    }
  });

  it("still gives each known mix-up its own reply", () => {
    for (const q of numbers) {
      q.slips.forEach((slip, i) => {
        const result = mark(q, slip.value.toPrecision(8));
        expect(result, `${q.id} slip ${i}`).toMatchObject({ valid: true, correct: false, reply: slip.reply });
      });
    }
  });
});

describe("ties and trailing zeros", () => {
  it("at an exact tie both nearest values are right, and nothing further away", () => {
    const q = current("cyclist-brakes"); // 20.25 m
    right(q, "20.2");
    right(q, "20.3");
    wrong(q, "20.1");
    wrong(q, "20.4");
    const r = current("return-time"); // 14.715
    right(r, "14.71");
    right(r, "14.72");
    wrong(r, "14.70");
    wrong(r, "14.73");
  });

  it("a trailing zero after the point is a claim, and must be right", () => {
    const q = current("cyclist-brakes");
    wrong(q, "20.0");
    wrong(q, "20.20");
    right(q, "20.250");
    wrong(q, "20.251");
  });

  it("a trailing zero in a whole number may be a rounding, but only one that keeps two figures", () => {
    const q = current("train-distance"); // 900 m
    right(q, "900");
    wrong(q, "1000");
    const r = current("cliff"); // 44.145 m, at least 2 figures
    right(r, "44");
    wrong(r, "40");
    wrong(r, "50");
  });
});

describe("answers kept on older revisions", () => {
  it("revision 1 of each question is still there, marked as it was when it was answered", () => {
    for (const q of numbers) {
      const first = bank.questions.find((x) => x.id === q.id && x.revision === 1) as NumberQuestion;
      expect(first, q.id).toBeDefined();
      expect(q.revision, q.id).toBeGreaterThan(1);
      expect(first.answer.tolerance, q.id).toBeGreaterThan(0);
      expect(first.answer.marking, q.id).toBeUndefined();
    }
    // The audit's first probe, on the revision it was found on: unchanged, so no stored score moves.
    const old = bank.questions.find((x) => x.id === "p21-cyclist-brakes" && x.revision === 1)!;
    expect(mark(old, "20.55")).toMatchObject({ valid: true, correct: true });
  });

  it("only the marking changed: the text, value, unit, figures, units and replies are the same", () => {
    for (const q of numbers) {
      const first = bank.questions.find((x) => x.id === q.id && x.revision === 1) as NumberQuestion;
      const strip = ({ revision: _r, answer, ...rest }: NumberQuestion) => {
        const { tolerance: _t, marking: _m, ...same } = answer;
        return { ...rest, answer: same };
      };
      expect(strip(q), q.id).toEqual(strip(first));
    }
  });
});
