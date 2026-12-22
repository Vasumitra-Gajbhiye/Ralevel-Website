// Every answer in the 2.1 bank, worked again from the question's own wording
// and written here as plain decimals and letters. Nothing in this file is
// computed from the bank: if a stored answer, a marking rule or a key changes,
// one of these lines fails and a person has to look.
//
// This was worked by the person correcting the Phase 7.5 audit, not by a
// Physics teacher. It shows the bank and the marker agree with one independent
// working. It is not the teacher's review, which is still to be done.
import { describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import type { ChoiceQuestion, NumberQuestion } from "../../questions/types";
import { grade } from "../grade";
import type { UnitId } from "../units";

vi.mock("server-only", () => ({}));

const [bank] = questionBanks("cambridge/physics/9702/2025-2027");
const current = (id: string) => bank.questions.filter((q) => q.id === `p21-${id}`).sort((a, b) => b.revision - a.revision)[0];

/**
 * id, the working, the value to ten figures at most, answers that are right,
 * and answers that must not be marked right. Each list was written by hand.
 */
const NUMBERS: [id: string, working: string, value: string, right: string[], notRight: string[]][] = [
  ["cyclist", "(600 − 200) ÷ 80", "5", ["5", "5.0", "5.00", "5e0"], ["4.9", "5.1", "5.01", "5.000000004", "-5", "10"]],
  ["lift", "(12 − 20) ÷ 16", "-0.5", ["-0.5", "−0.50", "-5e-1"], ["0.5", "-0.49", "-0.51", "-0.6", "-0.4", "2"]],
  ["skateboarder", "(−2.0 − 6.0) ÷ 4.0", "-2", ["-2", "-2.0", "−2.00"], ["2", "-1", "-2.1", "-1.9", "1"]],
  ["cable-car", "4 + 16 + 4 − 1", "23", ["23", "23.0"], ["22", "24", "23.5", "20", "25", "-23"]],
  ["drone", "½ × (−4 + 2) × 6", "-6", ["-6", "-6.0"], ["6", "-5", "-7", "-6.1", "10"]],
  ["ball-slope", "½ × 4 × 6 + ½ × 2 × 3", "15", ["15", "15.0"], ["9", "14", "16", "15.5", "20"]],
  ["sledge", "(−1 − 5) ÷ 4", "-1.5", ["-1.5", "-1.50"], ["1.5", "-1.4", "-1.6", "-2", "-1"]],
  ["tangent-car", "s = t², so v = 2t at 4.0 s", "8", ["8", "8.0"], ["7.9", "8.1", "9", "6", "12"]],
  ["lorry", "(−5.0 − 3.0) ÷ (6.0 − 2.0)", "-2", ["-2", "-2.0"], ["2", "-1.9", "-2.1", "-0.5"]],
  ["ramp-trolley", "s = −2t − t², so v = −2 − 2t at 2.0 s", "-6", ["-6", "-6.0"], ["6", "-5", "-5.9", "-8"]],
  ["overtake", "(30² − 10²) ÷ (2 × 200)", "2", ["2", "2.0", "2.00"], ["1.9", "2.1", "20", "-2"]],
  ["cyclist-brakes", "9.0² ÷ (2 × 2.0)", "20.25", ["20", "20.2", "20.3", "20.25", "20.250"], ["20.0", "20.1", "20.4", "21", "19", "20.24", "20.26", "20.55", "2e1"]],
  ["bus-stop", "90 km/h = 25 m/s, and −25 ÷ 5.0", "-5", ["-5", "-5.0"], ["5", "-18", "-4.9", "-5.1"]],
  ["train-distance", "108 km/h = 30 m/s, and ½ × 30 × 60", "900", ["900", "900.0", "9.0e2", "9.00 x 10^2"], ["899", "901", "910", "890", "1800", "3240"]],
  ["van-slows", "(15² − 5²) ÷ (2 × 40)", "2.5", ["2.5", "2.50"], ["2.4", "2.6", "3", "2", "-2.5", "32.4"]],
  ["stone-later", "15 − 9.81 × 2.0", "-4.62", ["-4.6", "-4.62", "−4.620"], ["4.62", "-4.5", "-4.7", "-4.61", "-4.63", "-4.60", "-5"]],
  ["return-time", "9.81 × 1.50", "14.715", ["14.7", "14.71", "14.72", "14.715", "14.7150"], ["14.6", "14.8", "14.70", "14.73", "14.716", "14.76", "15", "29.4"]],
  ["g-gradient", "2 × 4.85", "9.7", ["9.7", "9.70"], ["9.6", "9.8", "9.81", "9.71", "10", "4.85"]],
  ["bench", "2.00 × √(2 × 1.25 ÷ 9.81)", "1.009637555", ["1.01", "1.010", "1.0096", "1.00964", "1.009637555"], ["1.0", "1.00", "1.02", "1.011", "1.014", "1.0097", "1.009637554", "1.009637556"]],
  ["cliff", "t = 36 ÷ 12 = 3.0 s, and ½ × 9.81 × 3.0²", "44.145", ["44", "44.1", "44.14", "44.15", "44.145"], ["43", "45", "44.0", "44.2", "44.13", "44.16", "40"]],
  ["kicked-ball", "20 × cos 30° = 10√3", "17.32050808", ["17", "17.3", "17.32", "17.321", "17.3205", "17.32050808"], ["18", "17.0", "17.4", "17.31", "17.33", "17.66", "17.32050807", "17.32050809", "20"]],
  ["football", "12 ÷ cos 37°", "15.0256279", ["15", "15.0", "15.03", "15.026", "15.0256", "15.02562790"], ["14.9", "15.1", "15.02", "15.04", "15.025", "16", "15.02562789", "15.02562791", "12"]],
];

/** id, the letter, and why. Worked from the question, and for graph questions from the plotted points. */
const KEYS: [id: string, key: string, working: string][] = [
  ["swimmer", "b", "(50 − 20) ÷ 50 = 0.60"],
  ["fetch", "c", "180 ÷ 36 = 5.0, and it ends where it began"],
  ["train-sign", "d", "both negative: backwards and getting faster"],
  ["trolley-sign", "b", "moving left is negative, slowing means the acceleration opposes it"],
  ["cart-readings", "a", "−1 every second, through zero too"],
  ["robot-route", "b", "back to its start at 2 + 3 + 4 = 9 s"],
  ["lift-acceleration", "d", "6 ÷ 2 = 3, then 0, then −6 ÷ 3 = −2"],
  ["scooter-parts", "b", "gradients 1, 3, 0 and −2"],
  ["tangent-cyclist", "c", "s = t + ½t², so v = 1 + t = 3.0 at 2 s"],
  ["robot", "b", "½ × (4 − 2) × 6 = 6"],
  ["shuttle", "c", "+8 by 2 s, +4 then −4 by 6 s, then −4 each second: zero at 8 s"],
  ["furthest", "c", "the velocity is positive until 3 s"],
  ["flat-line", "a", "steady positive velocity is a steady positive gradient"],
  ["boat", "d", "(2 − (−6)) ÷ 4 = +2.0"],
  ["tangent-skater", "b", "s = 10t − t², so v = 10 − 2t = 6.0 at 2.0 s"],
  ["model-train", "c", "the velocity is never negative, and is zero at 10 s"],
  ["landing", "c", "u, v and s are known, and only this one has no a"],
  ["average-assumption", "b", "the mean of the ends is the average only for a steady change"],
  ["does-not-apply", "d", "air resistance changes the acceleration"],
  ["bouncing-ball", "a", "the floor's force changes the acceleration during the bounce"],
  ["derive-final", "b", "v = u + at, so u = v − at"],
  ["derive-no-time", "d", "½(u + v)(v − u) ÷ a"],
  ["derive-triangle", "a", "½ × t × at"],
  ["highest-point", "c", "at rest for an instant, still in free fall"],
  ["late-timer", "d", "a shorter t in 2h ÷ t² gives a larger g"],
  ["height-error", "a", "the same amount added to every h moves the line and leaves its gradient"],
  ["g-axes", "b", "h = ½gt²"],
  ["two-marbles", "b", "the same fall time, and three times the horizontal speed"],
  ["zero-at-top", "d", "only the vertical part of the velocity is zero there"],
];

describe("the number questions, against answers worked by hand", () => {
  it("lists every one that students are served, and no other", () => {
    const served = [...new Set(bank.questions.filter((q) => q.format === "number").map((q) => q.id.replace("p21-", "")))].sort();
    expect(NUMBERS.map(([id]) => id).sort()).toEqual(served);
  });

  it.each(NUMBERS)("%s: %s", (id, _working, value, right, notRight) => {
    const q = current(id) as NumberQuestion;
    expect(q.format).toBe("number");
    // The stored value is the hand-worked one, to the ten figures the marker supports.
    expect(Math.abs(q.answer.value - Number(value))).toBeLessThanOrEqual(5e-10 * Math.abs(Number(value)));
    const mark = (text: string) => grade(q, { text, unit: q.answer.unit as UnitId });
    expect(mark(value), `${id}: ${value}`).toMatchObject({ valid: true, correct: true });
    for (const text of right) expect(mark(text), `${id}: ${text} should be right`).toMatchObject({ valid: true, correct: true });
    for (const text of notRight) {
      const result = mark(text);
      // Either marked wrong, or refused before marking for having too few figures. Never right.
      expect(result.valid && result.correct, `${id}: ${text} must not be right`).toBe(false);
    }
  });
});

describe("the choice questions, against keys worked by hand", () => {
  it("lists every one that students are served, and no other", () => {
    const served = [...new Set(bank.questions.filter((q) => q.format === "choice").map((q) => q.id.replace("p21-", "")))].sort();
    expect(KEYS.map(([id]) => id).sort()).toEqual(served);
  });

  it.each(KEYS)("%s: %s (%s)", (id, key) => {
    const q = current(id) as ChoiceQuestion;
    expect(q.answer).toBe(key);
    for (const choice of q.choices) {
      expect(grade(q, { choice: choice.id }), `${id}: ${choice.id}`).toMatchObject({ valid: true, correct: choice.id === key });
    }
  });
});
