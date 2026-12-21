import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/study/days";
import { ATTEMPT_KINDS, dayWording, followUp, isDue, isEvidence, kindOf, type AttemptFacts } from "../follow-up";

const MON = "2026-12-21";
let clock = 0;

/** One answer. `at` always moves forward unless it is given. */
const answer = (question: string, correct: boolean, day: string, extra: Partial<AttemptFacts> = {}): AttemptFacts => ({
  question,
  correct,
  hint: false,
  at: ++clock,
  day,
  ...extra,
});
const miss = (question: string, day: string, extra: Partial<AttemptFacts> = {}) => answer(question, false, day, extra);
const hit = (question: string, day: string, extra: Partial<AttemptFacts> = {}) => answer(question, true, day, extra);

describe("opening a follow-up", () => {
  it("has nothing for no answers, or only right ones", () => {
    expect(followUp([])).toBeNull();
    expect(followUp([hit("a", MON), hit("b", addDays(MON, 1))])).toBeNull();
  });

  it("opens on a miss, due the next local day", () => {
    expect(followUp([miss("a", MON)])).toEqual({ status: "open", missedOn: MON, due: "2026-12-22" });
  });

  it("remembers the mix-up the miss showed, and leaves it out when there was none", () => {
    expect(followUp([miss("a", MON, { misconception: "area-as-slope" })])).toMatchObject({ misconception: "area-as-slope" });
    expect(followUp([miss("a", MON)])).not.toHaveProperty("misconception");
  });

  it("merges several misses into one, from the latest", () => {
    const state = followUp([
      miss("a", MON, { misconception: "first" }),
      miss("b", MON, { misconception: "second" }),
      miss("c", addDays(MON, 1)),
    ]);
    expect(state).toEqual({ status: "open", missedOn: "2026-12-22", due: "2026-12-23" });
  });

  it("takes the mix-up of the latest miss, even when an earlier one showed another", () => {
    const state = followUp([miss("a", MON, { misconception: "first" }), miss("b", MON, { misconception: "second" })]);
    expect(state).toMatchObject({ missedOn: MON, misconception: "second" });
  });

  it("moves the check on when the student misses again before it is due", () => {
    const state = followUp([miss("a", MON), miss("b", addDays(MON, 1))]);
    expect(state).toMatchObject({ status: "open", due: addDays(MON, 2) });
  });
});

describe("clearing a follow-up", () => {
  it("is not cleared by a right answer to a similar question on the same day", () => {
    const state = followUp([miss("a", MON), hit("b", MON)]);
    expect(state).toEqual({ status: "open", missedOn: MON, due: "2026-12-22" });
    expect(isDue(state, MON)).toBe(false);
  });

  it("is not cleared by any number of same-day retries", () => {
    const state = followUp([miss("a", MON), hit("b", MON), hit("c", MON), hit("d", MON)]);
    expect(state?.status).toBe("open");
  });

  it("is cleared by an unhinted right answer to a new question on a later day", () => {
    const state = followUp([miss("a", MON), hit("b", addDays(MON, 1))]);
    expect(state).toEqual({ status: "cleared", missedOn: MON, due: "2026-12-22", clearedOn: "2026-12-22" });
    expect(isDue(state, "2027-01-30")).toBe(false);
  });

  it("is cleared on any later day, not only the next", () => {
    expect(followUp([miss("a", MON), hit("b", addDays(MON, 9))])).toMatchObject({ status: "cleared", clearedOn: "2026-12-30" });
  });

  it("stays open with a hint, and moves the check to the day after", () => {
    const state = followUp([miss("a", MON), hit("b", addDays(MON, 1), { hint: true })]);
    expect(state).toEqual({ status: "open", missedOn: MON, due: "2026-12-23", hinted: true });
    expect(isDue(state, "2026-12-22")).toBe(false);
    expect(isDue(state, "2026-12-23")).toBe(true);
  });

  it("clears on a later unhinted answer after a hinted one", () => {
    const state = followUp([miss("a", MON), hit("b", "2026-12-22", { hint: true }), hit("c", "2026-12-23")]);
    expect(state).toMatchObject({ status: "cleared", clearedOn: "2026-12-23" });
  });

  it("is not cleared by a second answer on the day a hint was used", () => {
    const sameDay = [miss("a", MON), hit("b", "2026-12-22", { hint: true }), hit("c", "2026-12-22")];
    expect(followUp(sameDay)).toMatchObject({ status: "open", due: "2026-12-23", hinted: true });
    expect(followUp([...sameDay, hit("d", "2026-12-23")])).toMatchObject({ status: "cleared", clearedOn: "2026-12-23" });
  });

  it("is not cleared by an extra question from a set reopened on a later day", () => {
    const state = followUp([miss("a", MON), hit("b", addDays(MON, 1), { kind: "retry" })]);
    expect(state).toEqual({ status: "open", missedOn: MON, due: "2026-12-22" });
  });

  it("is not cleared by a right answer to a question answered before", () => {
    // `a` was the question missed, and `b` was answered right earlier. Neither is new on the later day.
    expect(followUp([miss("a", MON), hit("a", addDays(MON, 1))])?.status).toBe("open");
    expect(followUp([hit("b", MON), miss("a", MON), hit("b", addDays(MON, 1))])?.status).toBe("open");
    expect(followUp([miss("a", MON), miss("b", MON), hit("b", addDays(MON, 1))])?.status).toBe("open");
  });

  it("is not cleared by a right answer on an earlier day than the miss", () => {
    const state = followUp([miss("a", addDays(MON, 1), { at: 10 }), hit("b", MON, { at: 11 })]);
    expect(state?.status).toBe("open");
  });

  it("is reopened by another miss after clearing, due the day after that", () => {
    const state = followUp([miss("a", MON), hit("b", "2026-12-22"), miss("c", "2026-12-24", { misconception: "again" })]);
    expect(state).toEqual({ status: "open", missedOn: "2026-12-24", due: "2026-12-25", misconception: "again" });
    expect(state).not.toHaveProperty("clearedOn");
  });

  it("is not cleared by a right answer after the idea was reopened, until a later day", () => {
    const state = followUp([miss("a", MON), hit("b", "2026-12-22"), miss("c", "2026-12-24"), hit("d", "2026-12-24")]);
    expect(state?.status).toBe("open");
    expect(followUp([miss("a", MON), hit("b", "2026-12-22"), miss("c", "2026-12-24"), hit("d", "2026-12-25")])?.status).toBe("cleared");
  });

  it("does not drag a cleared one back by answering the cleared question again", () => {
    const state = followUp([miss("a", MON), hit("b", "2026-12-22"), hit("b", "2026-12-23"), hit("a", "2026-12-24")]);
    expect(state).toMatchObject({ status: "cleared", clearedOn: "2026-12-22" });
  });
});

describe("a withdrawn question", () => {
  const withdrawn = (id: string) => id === "gone";

  it("is ignored when it was missed", () => {
    expect(followUp([miss("gone", MON)], withdrawn)).toBeNull();
    const state = followUp([miss("a", MON), miss("gone", addDays(MON, 3))], withdrawn);
    expect(state).toEqual({ status: "open", missedOn: MON, due: "2026-12-22" });
  });

  it("does not reopen what was cleared", () => {
    const state = followUp([miss("a", MON), hit("b", "2026-12-22"), miss("gone", "2026-12-25")], withdrawn);
    expect(state).toMatchObject({ status: "cleared", clearedOn: "2026-12-22" });
  });

  it("never turns an earlier right answer into a mistake", () => {
    expect(followUp([hit("gone", MON), hit("b", addDays(MON, 1))], withdrawn)).toBeNull();
    expect(followUp([hit("gone", MON)], withdrawn)).toBeNull();
    // Without a way to withdraw it, the same right answer is still not a miss.
    expect(followUp([hit("gone", MON)])).toBeNull();
  });

  it("still clears an idea when it was answered right before it was withdrawn", () => {
    expect(followUp([miss("a", MON), hit("gone", addDays(MON, 1))], withdrawn)).toMatchObject({ status: "cleared" });
  });

  it("makes no difference to the answers around it", () => {
    const base = [miss("a", MON), hit("b", addDays(MON, 1))];
    expect(followUp([...base, miss("gone", addDays(MON, 5))], withdrawn)).toEqual(followUp(base));
  });
});

describe("the order and number of answers", () => {
  const history = [
    miss("a", MON, { misconception: "m" }),
    hit("b", MON),
    hit("c", "2026-12-22", { hint: true }),
    hit("d", "2026-12-23"),
    miss("e", "2026-12-26"),
    hit("f", "2026-12-27"),
  ];

  it("does not depend on the order they are given in", () => {
    const expected = followUp(history);
    expect(followUp([...history].reverse())).toEqual(expected);
    expect(followUp([history[3], history[0], history[5], history[2], history[1], history[4]])).toEqual(expected);
    expect(expected).toMatchObject({ status: "cleared", clearedOn: "2026-12-27", missedOn: "2026-12-26" });
  });

  it("does not change the answers it is given", () => {
    const copy = history.map((a) => ({ ...a }));
    followUp(history);
    expect(history).toEqual(copy);
  });

  it("is the same when every answer is sent twice", () => {
    const twice = history.flatMap((a) => [a, { ...a }]);
    expect(followUp(twice)).toEqual(followUp(history));
    expect(followUp([...twice].reverse())).toEqual(followUp(history));
  });

  it("is the same when a single answer is repeated, in any position", () => {
    for (const [i] of history.entries()) {
      expect(followUp([...history.slice(0, i + 1), history[i], ...history.slice(i + 1)]), `repeat ${i}`).toEqual(followUp(history));
    }
  });

  it("is the same wherever a repeated miss lands", () => {
    const one = [miss("a", MON, { at: 1 })];
    expect(followUp([...one, { ...one[0] }])).toEqual(followUp(one));
  });
});

describe("calendar boundaries", () => {
  const due = (day: string) => followUp([miss("a", day)])!.due;

  it("goes over the end of a month and a year", () => {
    expect(due("2026-12-31")).toBe("2027-01-01");
    expect(due("2026-01-31")).toBe("2026-02-01");
    expect(due("2026-04-30")).toBe("2026-05-01");
  });

  it("knows February", () => {
    expect(due("2027-02-28")).toBe("2027-03-01");
    expect(due("2028-02-28")).toBe("2028-02-29");
    expect(due("2028-02-29")).toBe("2028-03-01");
    expect(due("2100-02-28")).toBe("2100-03-01");
  });

  it("clears across the boundary, and not on the day itself", () => {
    expect(followUp([miss("a", "2026-12-31"), hit("b", "2026-12-31")])?.status).toBe("open");
    expect(followUp([miss("a", "2026-12-31"), hit("b", "2027-01-01")])).toMatchObject({ status: "cleared", clearedOn: "2027-01-01" });
    expect(followUp([miss("a", "2028-02-29"), hit("b", "2028-03-01")])?.status).toBe("cleared");
    expect(followUp([miss("a", "2028-02-28"), hit("b", "2028-02-29")])?.status).toBe("cleared");
  });

  it("is due on the day and after, never before", () => {
    const state = followUp([miss("a", "2028-02-28")]);
    expect(isDue(state, "2028-02-28")).toBe(false);
    expect(isDue(state, "2028-02-29")).toBe(true);
    expect(isDue(state, "2028-03-15")).toBe(true);
    expect(isDue(null, "2028-03-15")).toBe(false);
  });
});

describe("kindOf", () => {
  const missed = [miss("a", MON)];
  const next = addDays(MON, 1);

  it("is `first` for a new question on an idea that wasn't missed", () => {
    expect(kindOf([], { question: "a", day: MON })).toBe("first");
    expect(kindOf([hit("a", MON)], { question: "b", day: next })).toBe("first");
  });

  it("is `retry` for an extra question straight after a miss", () => {
    expect(kindOf(missed, { question: "b", day: MON, extra: true })).toBe("retry");
  });

  it("is `repeat` for a question answered before, whatever else is true", () => {
    expect(kindOf(missed, { question: "a", day: next })).toBe("repeat");
    expect(kindOf(missed, { question: "a", day: MON, extra: true })).toBe("repeat");
    expect(kindOf([hit("a", MON)], { question: "a", day: next })).toBe("repeat");
  });

  it("is `delayed` for a new question once the check was due", () => {
    expect(kindOf(missed, { question: "b", day: next })).toBe("delayed");
    expect(kindOf(missed, { question: "b", day: addDays(MON, 5) })).toBe("delayed");
  });

  it("is not `delayed` on the day of the miss, or after the idea was cleared", () => {
    expect(kindOf(missed, { question: "b", day: MON })).toBe("first");
    expect(kindOf([...missed, hit("b", next)], { question: "c", day: addDays(MON, 2) })).toBe("first");
  });

  it("is `delayed` again when a hint moved the check on and it is due", () => {
    const hinted = [...missed, hit("b", next, { hint: true })];
    expect(kindOf(hinted, { question: "c", day: next })).toBe("first");
    expect(kindOf(hinted, { question: "c", day: addDays(MON, 2) })).toBe("delayed");
  });

  it("does not count a miss on a withdrawn question as one that makes a check due", () => {
    expect(kindOf([miss("gone", MON)], { question: "b", day: next }, (id) => id === "gone")).toBe("first");
    expect(kindOf([miss("gone", MON)], { question: "b", day: next })).toBe("delayed");
  });

  it("is always one of the four kinds, and each is reachable", () => {
    expect([...ATTEMPT_KINDS].sort()).toEqual(["delayed", "first", "repeat", "retry"]);
    const reached = new Set([
      kindOf([], { question: "a", day: MON }),
      kindOf(missed, { question: "b", day: MON, extra: true }),
      kindOf(missed, { question: "a", day: next }),
      kindOf(missed, { question: "b", day: next }),
    ]);
    expect([...reached].sort()).toEqual([...ATTEMPT_KINDS].sort());
  });
});

describe("isEvidence", () => {
  it("counts first and delayed answers only", () => {
    expect(ATTEMPT_KINDS.filter(isEvidence)).toEqual(["first", "delayed"]);
    expect(isEvidence("retry")).toBe(false);
    expect(isEvidence("repeat")).toBe(false);
  });
});

describe("dayWording", () => {
  it("says today for today, and for a day that hasn't come", () => {
    expect(dayWording(MON, MON)).toBe("today");
    expect(dayWording("2026-12-22", MON)).toBe("today");
    expect(dayWording("2030-01-01", MON)).toBe("today");
  });

  it("says yesterday for the day before, across months and years", () => {
    expect(dayWording("2026-12-20", MON)).toBe("yesterday");
    expect(dayWording("2026-12-31", "2027-01-01")).toBe("yesterday");
    expect(dayWording("2027-02-28", "2027-03-01")).toBe("yesterday");
    expect(dayWording("2028-02-29", "2028-03-01")).toBe("yesterday");
  });

  it("names the day otherwise, without the year or a leading zero", () => {
    expect(dayWording("2026-12-19", MON)).toBe("on 19 December");
    expect(dayWording("2026-03-03", MON)).toBe("on 3 March");
    expect(dayWording("2028-02-29", "2028-03-05")).toBe("on 29 February");
    expect(dayWording("2025-12-31", "2026-01-02")).toBe("on 31 December");
  });

  it("does not move with the machine's time zone", () => {
    for (const tz of ["Pacific/Auckland", "America/Los_Angeles"]) {
      const before = process.env.TZ;
      process.env.TZ = tz;
      try {
        expect(dayWording("2026-12-19", MON)).toBe("on 19 December");
        expect(dayWording("2026-12-20", MON)).toBe("yesterday");
      } finally {
        if (before === undefined) delete process.env.TZ;
        else process.env.TZ = before;
      }
    }
  });
});
