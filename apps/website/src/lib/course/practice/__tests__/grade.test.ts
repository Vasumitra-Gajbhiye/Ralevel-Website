import { UNIT_IDS } from "../units";
import { describe, expect, it } from "vitest";
import type { ChoiceQuestion, NumberQuestion } from "../../questions/types";
import { grade } from "../grade";

const shared = {
  course: "cambridge/physics/9702/2025-2027",
  topicId: "2.1",
  skill: "s",
  points: ["2.1.1"],
  difficulty: 1,
  marks: 1,
  revision: 1,
  prompt: "p",
  hint: "h",
  right: "RIGHT",
  solution: [],
  explain: { section: "quantities", block: "b", title: "t" },
  review: { status: "unverified" },
} as const;

const choice: ChoiceQuestion = {
  ...shared,
  id: "c",
  format: "choice",
  answer: "b",
  choices: [
    { id: "a", md: "A", reply: "REPLY-A", misconception: "mix-a" },
    { id: "b", md: "B" },
    { id: "c", md: "C", reply: "REPLY-C" },
    { id: "d", md: "D" },
  ],
};

const speed = (extra: Partial<NumberQuestion["answer"]> = {}, more: Partial<NumberQuestion> = {}): NumberQuestion => ({
  ...shared,
  id: "n",
  format: "number",
  answer: { value: 5, unit: "m/s", tolerance: 0.05, md: "$5\\ \\text{m s}^{-1}$", ...extra },
  units: ["m", "km", "s", "m/s", "km/h", "m/s2"],
  slips: [],
  otherwise: "OTHERWISE",
  ...more,
});

const text = (t: string, unit?: string) => ({ text: t, unit });

describe("choice questions", () => {
  it("marks the right choice with the question's own reply", () => {
    expect(grade(choice, { choice: "b" })).toEqual({ valid: true, correct: true, reply: "RIGHT" });
  });

  it("answers a wrong choice with its own reply and mix-up", () => {
    expect(grade(choice, { choice: "a" })).toEqual({ valid: true, correct: false, reply: "REPLY-A", misconception: "mix-a" });
    expect(grade(choice, { choice: "c" })).toMatchObject({ correct: false, reply: "REPLY-C" });
  });

  it("can't be marked without one of its choices, so it never counts as an attempt", () => {
    for (const input of [{}, { choice: "" }, { choice: "e" }, { choice: "B" }, { choice: "__proto__" }]) {
      expect(grade(choice, input), JSON.stringify(input)).toMatchObject({ valid: false, field: "choice" });
    }
  });

  it("ignores a typed answer", () => {
    expect(grade(choice, { choice: "b", text: "999" })).toMatchObject({ correct: true });
  });
});

describe("number questions", () => {
  describe("equivalent units", () => {
    it("accepts 0.9 km for 900 m", () => {
      const q = speed({ value: 900, unit: "m", tolerance: 5 });
      expect(grade(q, text("0.9", "km"))).toMatchObject({ valid: true, correct: true });
      expect(grade(q, text("0.9 km"))).toMatchObject({ correct: true });
      expect(grade(q, text("900", "m"))).toMatchObject({ correct: true });
    });

    it("accepts 18 km/h for 5 m/s, and the reverse", () => {
      expect(grade(speed(), text("18", "km/h"))).toMatchObject({ correct: true });
      expect(grade(speed(), text("18 km h⁻¹"))).toMatchObject({ correct: true });
      expect(grade(speed({ value: 18, unit: "km/h", tolerance: 0.2 }), text("5", "m/s"))).toMatchObject({ correct: true });
    });

    it("treats the typed unit as the chosen one when they agree", () => {
      expect(grade(speed(), text("5 m/s", "m/s"))).toMatchObject({ correct: true });
      expect(grade(speed(), text("5 m s⁻¹", "m/s"))).toMatchObject({ correct: true });
    });

    it("notices the right number in another unit of the same kind", () => {
      const q = speed({ value: 900, unit: "m", tolerance: 5 });
      const result = grade(q, text("900", "km"));
      expect(result).toMatchObject({ valid: true, correct: false });
      expect(result.valid && result.reply).toMatch(/^Check the unit/);
    });
  });

  describe("the edge of the tolerance", () => {
    const q = speed({ value: 5, tolerance: 0.05 });
    it.each(["4.95", "5.05", "5", "-0.05e2", "5.0"])("%s is within it", (t) => {
      expect(grade(q, text(t, "m/s")), t).toMatchObject({ valid: true, correct: !t.startsWith("-") });
    });
    it.each(["4.9499", "5.0501", "4.94", "5.06"])("%s is just outside it", (t) => {
      expect(grade(q, text(t, "m/s")), t).toMatchObject({ valid: true, correct: false, reply: "OTHERWISE" });
    });

    it("absorbs binary rounding exactly at the edge", () => {
      const tenth = speed({ value: 0.2, tolerance: 0.1 });
      expect(grade(tenth, text("0.3", "m/s"))).toMatchObject({ correct: true });
      expect(grade(tenth, text("0.1", "m/s"))).toMatchObject({ correct: true });
      expect(grade(tenth, text("0.3001", "m/s"))).toMatchObject({ correct: false });
      expect(grade(speed({ value: 14.715, tolerance: 0.2 }), text("14.92", "m/s"))).toMatchObject({ correct: false });
      expect(grade(speed({ value: 14.715, tolerance: 0.2 }), text("14.915", "m/s"))).toMatchObject({ correct: true });
    });

    it("applies it after converting units", () => {
      const m = speed({ value: 900, unit: "m", tolerance: 5 });
      expect(grade(m, text("0.905", "km"))).toMatchObject({ correct: true });
      expect(grade(m, text("0.8949", "km"))).toMatchObject({ correct: false });
      expect(grade(m, text("0.9051", "km"))).toMatchObject({ correct: false });
    });

    it("handles a zero answer and a negative answer", () => {
      const zero = speed({ value: 0, tolerance: 0.05 });
      expect(grade(zero, text("0", "m/s"))).toMatchObject({ correct: true });
      expect(grade(zero, text("-0", "m/s"))).toMatchObject({ correct: true });
      expect(grade(zero, text("0.05", "m/s"))).toMatchObject({ correct: true });
      expect(grade(zero, text("0.06", "m/s"))).toMatchObject({ correct: false });
      const negative = speed({ value: -0.5, tolerance: 0.005 });
      expect(grade(negative, text("−0.5", "m/s"))).toMatchObject({ correct: true });
      expect(grade(negative, text("–0.505", "m/s"))).toMatchObject({ correct: true });
      expect(grade(negative, text("-0.51", "m/s"))).toMatchObject({ correct: false });
      expect(grade(negative, text("0.5", "m/s"))).toMatchObject({ correct: false });
    });

    it("marks scientific notation like any other number", () => {
      const big = speed({ value: 1200, unit: "m", tolerance: 1 });
      for (const t of ["1.2e3", "1.2 x 10^3", "1.2×10³", "1200"]) expect(grade(big, text(t, "m")), t).toMatchObject({ correct: true });
      expect(grade(big, text("1.2×10⁻³", "m"))).toMatchObject({ correct: false });
    });
  });

  describe("a unit that can't be right", () => {
    it("explains a unit of the wrong kind when the number is right", () => {
      const result = grade(speed(), text("5", "m"));
      expect(result).toMatchObject({ valid: true, correct: false });
      expect(result.valid && result.reply).toMatch(/number is right, but the unit isn’t/);
      expect(grade(speed(), text("5 s"))).toMatchObject({ correct: false });
    });

    it("gives the question's reply when both number and unit are wrong", () => {
      expect(grade(speed(), text("7", "m"))).toMatchObject({ correct: false, reply: "OTHERWISE" });
    });

    it("prefers a slip over the unit message when the number shows a known mix-up", () => {
      const q = speed({}, { slips: [{ value: 10, reply: "SLIP", misconception: "mix" }] });
      expect(grade(q, text("10", "s"))).toMatchObject({ correct: false, reply: "SLIP", misconception: "mix" });
    });
  });

  describe("an answer that can't be marked yet", () => {
    it("asks for a unit when none is given or typed", () => {
      expect(grade(speed(), text("5"))).toEqual({ valid: false, field: "unit", message: "Choose a unit too." });
      expect(grade(speed(), text("5", ""))).toMatchObject({ valid: false, field: "unit" });
    });

    it("rejects a chosen unit the question doesn't offer, or doesn't exist", () => {
      const q = speed({}, { units: ["m", "m/s"] });
      expect(grade(q, text("5", "km/h"))).toMatchObject({ valid: false, field: "unit" });
      expect(grade(q, text("5", "kg"))).toMatchObject({ valid: false, field: "unit" });
      expect(grade(q, text("5", "m s^-1"))).toMatchObject({ valid: false, field: "unit" });
      expect(grade(q, text("5", "__proto__"))).toMatchObject({ valid: false, field: "unit" });
    });

    it("rejects a typed unit the question doesn't offer", () => {
      const q = speed({}, { units: ["m", "m/s"] });
      expect(grade(q, text("18 km/h"))).toMatchObject({ valid: false, field: "unit" });
    });

    it("reports a conflict between the typed and the chosen unit", () => {
      expect(grade(speed(), text("5 km", "m"))).toMatchObject({ valid: false, field: "unit" });
      expect(grade(speed(), text("5 m/s", "km/h"))).toMatchObject({ valid: false, field: "unit" });
    });

    it("reports unreadable text on the text field", () => {
      for (const t of ["", "  ", "2+2", "1/2", "1,5", "abc", "5 lb", "1".repeat(50)]) {
        expect(grade(speed(), text(t, "m/s")), t).toMatchObject({ valid: false, field: "text" });
      }
      expect(grade(speed(), { unit: "m/s" })).toMatchObject({ valid: false, field: "text" });
    });
  });

  describe("a significant-figure requirement", () => {
    const q = speed({ value: 14.715, tolerance: 0.1, figures: 3 });
    it("is an invalid answer, never a wrong attempt, even when the value is right", () => {
      for (const t of ["15", "14", "1.5e1"]) {
        expect(grade(q, text(t, "m/s")), t).toEqual({ valid: false, field: "text", message: "Give at least 3 significant figures." });
      }
    });
    it("accepts at least that many", () => {
      for (const t of ["14.7", "14.71", "14.715", "1.47e1", "14.8"]) expect(grade(q, text(t, "m/s")), t).toMatchObject({ valid: true, correct: true });
    });
    it("applies to a wrong value too, so the check says nothing about correctness", () => {
      expect(grade(q, text("3", "m/s"))).toMatchObject({ valid: false, field: "text" });
      expect(grade(q, text("3.00", "m/s"))).toMatchObject({ valid: true, correct: false });
    });
    it("lets an exact zero through", () => {
      expect(grade(speed({ value: 0, tolerance: 0.01, figures: 3 }), text("0", "m/s"))).toMatchObject({ valid: true, correct: true });
    });
    it("counts figures in the typed text, not the converted value", () => {
      const m = speed({ value: 900, unit: "m", tolerance: 5, figures: 2 });
      expect(grade(m, text("0.9", "km"))).toMatchObject({ valid: false, field: "text" });
      expect(grade(m, text("0.90", "km"))).toMatchObject({ valid: true, correct: true });
    });
  });

  describe("slips", () => {
    const q = speed(
      { value: 5, tolerance: 0.05 },
      {
        slips: [
          { value: 10, reply: "SLIP-10", misconception: "m10" },
          { value: -5, reply: "SLIP-NEG" },
          { value: 7.5, tolerance: 0.5, reply: "SLIP-WIDE", misconception: "wide" },
          { value: 8, tolerance: 0.5, reply: "SLIP-8", misconception: "m8" },
        ],
      },
    );

    it("each one grades as incorrect, with its own reply and mix-up", () => {
      expect(grade(q, text("10", "m/s"))).toEqual({ valid: true, correct: false, reply: "SLIP-10", misconception: "m10" });
      const negative = grade(q, text("-5", "m/s"));
      expect(negative).toMatchObject({ correct: false, reply: "SLIP-NEG" });
      expect(negative).not.toHaveProperty("misconception", expect.anything());
      expect(grade(q, text("9.96", "m/s"))).toMatchObject({ reply: "SLIP-10" });
    });

    it("uses its own tolerance, and the answer's when it has none", () => {
      expect(grade(q, text("7.2", "m/s"))).toMatchObject({ reply: "SLIP-WIDE" });
      expect(grade(q, text("10.06", "m/s"))).toMatchObject({ reply: "OTHERWISE" });
    });

    it("picks the nearest slip when two overlap", () => {
      expect(grade(q, text("7.9", "m/s"))).toMatchObject({ reply: "SLIP-8" });
      expect(grade(q, text("7.6", "m/s"))).toMatchObject({ reply: "SLIP-WIDE" });
    });

    it("is found through another unit of the same kind", () => {
      expect(grade(q, text("36", "km/h"))).toMatchObject({ reply: "SLIP-10" });
    });

    it("never beats the right answer", () => {
      const overlap = speed({ value: 5, tolerance: 1 }, { slips: [{ value: 5.5, reply: "SLIP" }] });
      expect(grade(overlap, text("5.5", "m/s"))).toMatchObject({ correct: true });
    });

    it("falls through to the question's own reply for any other wrong value", () => {
      const other = grade(q, text("123", "m/s"));
      expect(other).toMatchObject({ correct: false, reply: "OTHERWISE" });
      expect(other).not.toHaveProperty("misconception", expect.anything());
    });
  });
});

// From the independent audit of Phase 7.5: capitals in a unit, and rounding too far.
describe("what the student is told, without changing the mark", () => {
  const exact = (value: number, figures?: number) => speed({ value, figures, tolerance: undefined, marking: { rule: "exact" } });

  it("reminds them how the unit is written when they typed capitals", () => {
    const right = grade(exact(5), text("5 M/S"));
    expect(right).toMatchObject({ valid: true, correct: true });
    expect(right.valid && right.reply).toBe("RIGHT Write the unit as $\\text{m s}^{-1}$: in SI units a capital letter means something else.");
    // The same mark as lower case, and nothing added when it was typed as printed or chosen from the list.
    expect(grade(exact(5), text("5 m/s"))).toEqual({ valid: true, correct: true, reply: "RIGHT" });
    expect(grade(exact(5), text("5", "m/s"))).toEqual({ valid: true, correct: true, reply: "RIGHT" });
    expect(grade(exact(5), text("6 M/S"))).toMatchObject({ valid: true, correct: false, reply: "OTHERWISE" });
  });

  it("says when the right value was rounded too far, and still marks it wrong", () => {
    expect(grade(exact(23), text("20", "m/s"))).toEqual({ valid: true, correct: false, reply: "You rounded too far. Keep at least 2 significant figures. OTHERWISE" });
    expect(grade(exact(23), text("23", "m/s"))).toMatchObject({ correct: true });
    expect(grade(exact(23), text("30", "m/s"))).toEqual({ valid: true, correct: false, reply: "OTHERWISE" });
    // A range read from a graph is not a rounding rule.
    expect(grade(speed({ value: 23, tolerance: undefined, marking: { rule: "measured", range: 0.2, reason: "Read from a printed graph by eye." } }), text("20", "m/s"))).toMatchObject({ correct: false, reply: "OTHERWISE" });
  });
});

describe("AS quantities", () => {
  it.each([
    ["kg", 2, "2000 g"], ["J", 1500, "1.5 kJ"], ["kW", 3, "3000 W"], ["Pa", 4500, "4.5 kPa"],
    ["N", 12, "12 N"], ["Hz", 50, "50 Hz"], ["m3", 2, "2 m^3"], ["kg/m3", 1000, "1000 kg m^-3"],
    ["N s", 3, "3 kg m s⁻¹"], ["kg m/s", 4, "4 N s"], ["m", 5e-7, "500 nm"], ["nm", 550, "0.55 μm"],
    ["cm", 5, "50 mm"], ["mm", 0.4, "400 µm"], ["rad", Math.PI, "180°"], ["°", 90, "1.57 rad"],
    ["V", 2, "2000 mV"], ["mA", 200, "0.20 A"], ["Ω", 2000, "2 kΩ"], ["kΩ", 2, "2000 ohms"],
    ["unitless", 0.8, "80%"], ["%", 25, "0.25 unitless"],
  ] as const)("marks %s in an equivalent unit", (unit, value, typed) => {
    const q = speed({ unit, value, marking: { rule: "exact" } }, { units: UNIT_IDS });
    expect(grade(q, text(typed))).toMatchObject({ valid: true, correct: true, reply: "RIGHT" });
  });

  it("keeps moments distinct from wavelengths and energy", () => {
    const q = speed({ unit: "N m" }, { units: ["N m", "nm", "J"] });
    expect(grade(q, text("5 N·m"))).toMatchObject({ correct: true });
    for (const t of ["5 nm", "5 J"]) expect(grade(q, text(t))).toMatchObject({ correct: false });
  });

  it("accepts a bare number only when no unit is needed", () => {
    const q = speed({ unit: "unitless" }, { units: ["unitless"] });
    expect(grade(q, text("5"))).toMatchObject({ correct: true });
  });

  it("keeps tiny charges distinct and respects precision after a conversion", () => {
    const q = speed({ unit: "C", value: 1.6e-19, marking: { rule: "measured", range: 1e-21, reason: "Instrument resolution" } }, { units: ["C", "A"] });
    expect(grade(q, text("0 C"))).toMatchObject({ correct: false });
    const wave = speed({ unit: "m", value: 5.475e-7, marking: { rule: "exact" }, figures: 3 }, { units: ["m", "nm"] });
    expect(grade(wave, text("548 nm"))).toMatchObject({ correct: true });
    expect(grade(wave, text("548.0 nm"))).toMatchObject({ correct: false });
  });
});
