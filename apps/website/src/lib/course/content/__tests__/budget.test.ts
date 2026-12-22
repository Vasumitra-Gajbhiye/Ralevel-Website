// Phase 7.5.6b, audit A17: the spending limit and the cost record for AI
// drafting. Every figure here is made up. No AI is called and nothing is spent.
import { describe, expect, it } from "vitest";
import { charge, costLine, dollars, isClosed, isSpent, lapse, newBudget, parseBudget, parseDayLimit, spentSince, PRACTICE_RATES, priceOf, readBudget, reconcile, RESERVE_USAGE, reserveOf, tokensOf, validRates, type Budget } from "../budget";

const RATES = { limitMicros: 2_000_000, inMicrosPerMTok: 3_000_000, outMicrosPerMTok: 15_000_000 };
const at = new Date("2026-12-22T10:00:00Z");
const entry = (step: number, inputTokens: number, outputTokens: number, reported = false) => ({ step, at, run: "run_a", taskId: "1", work: "draft" as const, usage: { inputTokens, outputTokens }, reported });

describe("the owner's setting", () => {
  it("reads a limit and two prices, in dollars", () => {
    expect(parseBudget("limit=2.00,in=3.00,out=15.00")).toEqual(RATES);
    expect(parseBudget(" out=15 , limit=0.5 , in=3 ")).toEqual({ limitMicros: 500_000, inMicrosPerMTok: 3_000_000, outMicrosPerMTok: 15_000_000 });
    // A day's limit is read apart, and never becomes part of a job's own record.
    expect(parseBudget("limit=2.00,in=3.00,out=15.00,day=10")).toEqual(RATES);
    expect(parseDayLimit("limit=2.00,in=3.00,out=15.00,day=10")).toBe(10_000_000);
    expect(parseDayLimit("limit=2.00,in=3.00,out=15.00")).toBe(2_000_000);
    expect(parseDayLimit("limit=2.00,in=3.00,out=15.00,day=2")).toBe(2_000_000);
    expect(parseDayLimit(undefined)).toBeNull();
  });

  it("is off when it is missing, incomplete, repeated, out of range or not a number", () => {
    for (const raw of [
      undefined,
      null,
      "",
      "on",
      "true",
      "limit=2.00",
      "limit=2.00,in=3.00",
      "limit=2.00,in=3.00,out=15.00,extra=1",
      "limit=2.00,in=3.00,in=15.00",
      "limit=0,in=3,out=15",
      "limit=0.001,in=3,out=15",
      "limit=51,in=3,out=15",
      "limit=2,in=0,out=15",
      "limit=2,in=3,out=-15",
      "limit=2,in=3,out=1e9",
      "limit=two,in=3,out=15",
      "limit=2;in=3;out=15",
      "LIMIT=2,in=3,out=15",
    ]) {
      expect(parseBudget(raw), String(raw)).toBeNull();
    }
  });
});

describe("the cost of a step", () => {
  it("is tokens at the two prices, rounded up, and never nothing", () => {
    expect(priceOf({ inputTokens: 1_000_000, outputTokens: 0 }, RATES)).toBe(3_000_000);
    expect(priceOf({ inputTokens: 0, outputTokens: 1_000_000 }, RATES)).toBe(15_000_000);
    expect(priceOf({ inputTokens: 5000, outputTokens: 800 }, RATES)).toBe(15_000 + 12_000);
    expect(priceOf({ inputTokens: 1, outputTokens: 0 }, RATES)).toBe(3);
    expect(priceOf({ inputTokens: 0, outputTokens: 0 }, RATES)).toBe(1);
  });

  it("guesses tokens from size at four characters each, rounded up", () => {
    expect([tokensOf(0), tokensOf(1), tokensOf(4), tokensOf(5), tokensOf(40_000), tokensOf(-3)]).toEqual([0, 1, 1, 2, 10_000, 0]);
  });
});

describe("a job's budget", () => {
  it("starts at the owner's limit, or a lower one if asked, never a higher", () => {
    expect(newBudget(RATES, { madeUp: false })).toMatchObject({ limitMicros: 2_000_000, spentMicros: 0, entries: [], madeUp: false });
    expect(newBudget(RATES, { limitMicros: 500_000, madeUp: false }).limitMicros).toBe(500_000);
    expect(newBudget(RATES, { limitMicros: 9_000_000, madeUp: false }).limitMicros).toBe(2_000_000);
    expect(newBudget(PRACTICE_RATES, { madeUp: true }).madeUp).toBe(true);
  });

  it("adds each step once, however often it is recorded", () => {
    let budget = newBudget(RATES, { madeUp: false });
    budget = charge(budget, entry(1, 5000, 800));
    budget = charge(budget, entry(1, 5000, 800));
    budget = charge(budget, entry(2, 2000, 400, true));
    expect(budget.spentMicros).toBe(27_000 + 12_000);
    expect(budget.entries.map((e) => [e.step, e.micros, e.reported])).toEqual([[1, 27_000, false], [2, 12_000, true]]);
  });

  it("is spent at the limit, and not a micro before", () => {
    const budget = newBudget(RATES, { limitMicros: 27_000, madeUp: false });
    expect(isSpent(budget)).toBe(false);
    expect(isSpent(charge(budget, entry(1, 5000, 799)))).toBe(false);
    expect(isSpent(charge(budget, entry(1, 5000, 800)))).toBe(true);
    expect(isSpent(undefined)).toBe(false);
    expect(isSpent(null)).toBe(false);
    // Nothing spent is not the same as allowed to spend: a job with no budget is closed.
    expect(isClosed(undefined)).toBe(true);
    expect(isClosed(null)).toBe(true);
    expect(isClosed(budget)).toBe(false);
    expect(isClosed(charge(budget, entry(1, 5000, 800)))).toBe(true);
  });
});

// From the second independent review: the stored budget is a free-form value, and {} was treated as open.
describe("a budget as it comes out of the database", () => {
  const good = (): Budget => charge(charge(newBudget(RATES, { madeUp: false }), entry(1, 5000, 800)), entry(2, 2000, 400, true));
  const without = (key: keyof Budget) => {
    const { [key]: _, ...rest } = good();
    return rest;
  };

  it("is usable when every part is there and adds up", () => {
    expect(readBudget(good())).toEqual(good());
    expect(readBudget(newBudget(PRACTICE_RATES, { madeUp: true }))).toMatchObject({ spentMicros: 0, entries: [] });
    // Dates come back from the database as dates, or as text through JSON.
    expect(readBudget(JSON.parse(JSON.stringify(good())))).not.toBeNull();
    expect(isClosed(good())).toBe(false);
  });

  it("is closed, never open, for the three the reviewer found and for nothing at all", () => {
    for (const value of [{}, { spentMicros: 5 }, { limitMicros: 5 }, undefined, null]) {
      expect(readBudget(value), JSON.stringify(value)).toBeNull();
      expect(isClosed(value), JSON.stringify(value)).toBe(true);
      expect(isSpent(value)).toBe(false);
    }
  });

  it("is closed when any one part is missing", () => {
    for (const key of ["limitMicros", "inMicrosPerMTok", "outMicrosPerMTok", "spentMicros", "entries", "madeUp"] as const) {
      expect(readBudget(without(key)), key).toBeNull();
      expect(isClosed(without(key)), key).toBe(true);
    }
  });

  it("is closed when a number is not a whole, finite, sensible one", () => {
    const bad = [NaN, Infinity, -Infinity, -1, 0.5, "5", null, {}, [], true, 2 ** 53];
    for (const key of ["limitMicros", "inMicrosPerMTok", "outMicrosPerMTok", "spentMicros"] as const) {
      for (const value of bad) expect(isClosed({ ...good(), [key]: value }), `${key}=${String(value)}`).toBe(true);
    }
    // No limit and no price of nothing, and no limit above what any job may have.
    for (const key of ["limitMicros", "inMicrosPerMTok", "outMicrosPerMTok"] as const) expect(isClosed({ ...good(), [key]: 0 }), key).toBe(true);
    expect(isClosed({ ...good(), limitMicros: 50_000_001 })).toBe(true);
    expect(isClosed({ ...good(), inMicrosPerMTok: 1_000_000_001 })).toBe(true);
    // Zero spent is fine. A limit that looks huge because spending looks negative is not.
    expect(isClosed({ ...newBudget(RATES, { madeUp: false }), spentMicros: 0 })).toBe(false);
  });

  it("is closed when the record of steps is damaged or does not add up to what was spent", () => {
    const b = good();
    const cases: [string, unknown][] = [
      ["entries not a list", { ...b, entries: {} }],
      ["an entry that is nothing", { ...b, entries: [null] }],
      ["an entry with no cost", { ...b, entries: [{ ...b.entries[0], micros: undefined }, b.entries[1]] }],
      ["a negative cost", { ...b, entries: [{ ...b.entries[0], micros: -27_000 }, b.entries[1]] }],
      ["a cost of nothing", { ...b, entries: [{ ...b.entries[0], micros: 0 }, b.entries[1]] }],
      ["tokens that are not numbers", { ...b, entries: [{ ...b.entries[0], inputTokens: "many" }, b.entries[1]] }],
      ["one step twice", { ...b, entries: [b.entries[0], { ...b.entries[1], step: 1 }] }],
      ["a step numbered nought", { ...b, entries: [{ ...b.entries[0], step: 0 }, b.entries[1]] }],
      ["no run named", { ...b, entries: [{ ...b.entries[0], run: "" }, b.entries[1]] }],
      ["work of an unknown kind", { ...b, entries: [{ ...b.entries[0], work: "refund" }, b.entries[1]] }],
      ["no date", { ...b, entries: [{ ...b.entries[0], at: "soon" }, b.entries[1]] }],
      ["spent less than its steps cost", { ...b, spentMicros: b.spentMicros - 1 }],
      ["spent more than its steps cost", { ...b, spentMicros: b.spentMicros + 1 }],
      ["a step removed to make room", { ...b, entries: [b.entries[0]] }],
      ["lapsed not a list", { ...b, lapsed: "none" }],
      ["a lapsed amount of nothing", { ...b, lapsed: [{ at, run: "r", taskId: "1", work: "draft", micros: 0, why: "expired" }] }],
      ["made up, as text", { ...b, madeUp: "false" }],
      ["a list", [b]],
      ["text", JSON.stringify(b)],
      ["a number", 5],
    ];
    for (const [name, value] of cases) {
      expect(readBudget(value), name).toBeNull();
      expect(isClosed(value), name).toBe(true);
    }
  });

  it("checks rates on their own too", () => {
    expect(validRates(RATES)).toBe(true);
    expect(validRates(PRACTICE_RATES)).toBe(true);
    for (const bad of [{}, null, { ...RATES, limitMicros: -5 }, { ...RATES, inMicrosPerMTok: NaN }, { ...RATES, outMicrosPerMTok: 0 }, { limitMicros: 5 }]) expect(validRates(bad)).toBe(false);
  });
});

describe("work that is out with a run", () => {
  const budget = newBudget(RATES, { limitMicros: 200_000, madeUp: false });

  it("sets aside a generous step at the job's prices, or its dearest step so far", () => {
    const one = priceOf(RESERVE_USAGE, RATES);
    expect(one).toBe(60_000 + 60_000);
    expect(reserveOf(budget)).toBe(one);
    expect(reserveOf(charge(budget, entry(1, 5000, 800)))).toBe(one);
    expect(reserveOf(charge(budget, entry(1, 100_000, 20_000, true)))).toBe(600_000);
  });

  it("refuses new work once spending and work under way together reach the limit", () => {
    expect(isClosed(budget, 0)).toBe(false);
    expect(isClosed(budget, 120_000)).toBe(false);
    expect(isClosed(budget, 199_999)).toBe(false);
    expect(isClosed(budget, 200_000)).toBe(true);
    expect(isClosed(budget, 240_000)).toBe(true);
    const part = charge(budget, entry(1, 5000, 800));
    expect(isClosed(part, 200_000 - 27_000 - 1)).toBe(false);
    expect(isClosed(part, 200_000 - 27_000)).toBe(true);
    // A reservation that is not a sensible number closes, it never opens.
    for (const reserved of [NaN, -1, Infinity]) expect(isClosed(budget, reserved)).toBe(true);
  });

  it("counts against the owner's present limit when that is now lower than the job's", () => {
    const part = charge(budget, entry(1, 5000, 800));
    expect(isClosed(part, 0, 2_000_000)).toBe(false);
    expect(isClosed(part, 0, 27_000)).toBe(true);
    expect(isSpent(part, 27_000)).toBe(true);
    expect(isSpent(part, 27_001)).toBe(false);
    for (const cap of [0, -5, NaN, 0.5]) expect(isClosed(part, 0, cap)).toBe(true);
  });

  it("counts work never handed in at the amount set aside, apart from the steps, and still adds up", () => {
    const part = charge(budget, entry(1, 5000, 800));
    const after = lapse(part, { at, run: "run_b", taskId: "2", work: "check", micros: 120_000, why: "expired" });
    expect(after.spentMicros).toBe(147_000);
    expect(after.entries).toHaveLength(1);
    expect(readBudget(after)).not.toBeNull();
    expect(reconcile({ steps: 1, budget: after })).toMatchObject({ matches: true, total: 147_000, recorded: 147_000, assumed: 1 });
    expect(costLine({ steps: 1, budget: after })).toBe("$0.15 of $0.20, estimated from the size of each step · 1 step was never handed in and counted at the amount set aside");
    expect(isClosed(lapse(after, { at, run: "run_c", taskId: "3", work: "draft", micros: 60_000, why: "stopped" }))).toBe(true);
  });

  it("says a damaged record is damaged, and never that it matches", () => {
    const broken = { ...charge(budget, entry(1, 5000, 800)), limitMicros: undefined } as unknown as Budget;
    expect(reconcile({ steps: 1, budget: broken })).toMatchObject({ matches: false });
    expect(costLine({ steps: 1, budget: broken })).toBe("cost record damaged: this job can take no more work");
    expect(costLine({ steps: 1, budget: {} as Budget })).toBe("cost record damaged: this job can take no more work");
    const off = { ...charge(budget, entry(1, 5000, 800)), spentMicros: 5 };
    expect(costLine({ steps: 1, budget: off })).toContain("cost record damaged");
  });
});

describe("checking the record", () => {
  const spent = (steps: number): Budget => Array.from({ length: steps }, (_, i) => i + 1).reduce((b, step) => charge(b, entry(step, 5000, 800)), newBudget(RATES, { madeUp: false }));

  it("matches when every step has one cost and they add up", () => {
    expect(reconcile({ steps: 3, budget: spent(3) })).toEqual({ steps: 3, entries: 3, missing: 0, total: 81_000, recorded: 81_000, estimated: 3, assumed: 0, matches: true, over: false });
    expect(reconcile({ steps: 0, budget: spent(0) })).toMatchObject({ matches: true, total: 0 });
  });

  it("says so when a step has no cost, a cost has no step, or the sum is wrong", () => {
    expect(reconcile({ steps: 4, budget: spent(3) })).toMatchObject({ missing: 1, matches: false });
    expect(reconcile({ steps: 2, budget: spent(3) })).toMatchObject({ missing: 0, matches: false });
    expect(reconcile({ steps: 3, budget: { ...spent(3), spentMicros: 80_000 } })).toMatchObject({ total: 81_000, recorded: 80_000, matches: false });
    const twice = spent(2);
    expect(reconcile({ steps: 2, budget: { ...twice, entries: [twice.entries[0], twice.entries[0]] } })).toMatchObject({ matches: false });
  });

  it("has nothing to say about a job from before costs were recorded", () => {
    expect(reconcile({ steps: 5 })).toBeNull();
    expect(costLine({ steps: 5 })).toBeNull();
    expect(costLine({ steps: 5, budget: null })).toBeNull();
  });
});

describe("what the runs page says", () => {
  it("writes money to the cent, and says when it is less than one", () => {
    expect([dollars(0), dollars(1), dollars(4_999), dollars(5_000), dollars(81_000), dollars(2_000_000), dollars(12_345_678)]).toEqual(["$0.00", "under $0.01", "under $0.01", "$0.01", "$0.08", "$2.00", "$12.35"]);
  });

  it("gives what was spent of the limit, and how the figure was reached", () => {
    const budget = charge(newBudget(RATES, { madeUp: false }), entry(1, 5000, 800));
    expect(costLine({ steps: 1, budget })).toBe("$0.03 of $2.00, estimated from the size of each step");
    const reported = charge(newBudget(RATES, { madeUp: false }), entry(1, 5000, 800, true));
    expect(costLine({ steps: 1, budget: reported })).toBe("$0.03 of $2.00, from the tokens each run reported");
  });

  it("never lets a practice run look like money spent", () => {
    const budget = charge(newBudget(PRACTICE_RATES, { madeUp: true }), entry(1, 5000, 800));
    expect(costLine({ steps: 1, budget })).toBe("$0.03 of $5.00, at made-up prices, nothing was spent");
  });

  it("says when the limit was reached, and when the record is incomplete", () => {
    const over = charge(newBudget(RATES, { limitMicros: 20_000, madeUp: false }), entry(1, 5000, 800));
    expect(costLine({ steps: 1, budget: over })).toBe("$0.03 of $0.02, estimated from the size of each step · limit reached");
    expect(costLine({ steps: 3, budget: over })).toBe("$0.03 of $0.02, estimated from the size of each step · limit reached · cost record incomplete: 3 steps, 1 with a cost");
  });
});

describe("what a job counted since a moment", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 22, h));
  const whole = () => {
    let b = newBudget(RATES, { madeUp: false });
    b = charge(b, { step: 1, at: at(1), run: "r", taskId: "1", work: "draft", usage: { inputTokens: 1000, outputTokens: 100 }, reported: true });
    b = lapse(b, { at: at(5), run: "r", taskId: "2", work: "draft", micros: 700, why: "expired" });
    return charge(b, { step: 2, at: at(9), run: "r", taskId: "1", work: "check", usage: { inputTokens: 2000, outputTokens: 200 }, reported: true });
  };

  it("adds the steps and the assumed amounts from then on, and nothing from before", () => {
    const b = whole();
    expect(spentSince(b, at(0))).toBe(b.spentMicros);
    expect(spentSince(b, at(5))).toBe(700 + 9_000);
    expect(spentSince(b, at(9))).toBe(9_000);
    expect(spentSince(b, at(10))).toBe(0);
  });

  it("counts a record that can't be read whole at the most it shows, whenever that was", () => {
    const { limitMicros: _limit, ...noLimit } = whole();
    expect(spentSince(noLimit, at(23))).toBe(4_500 + 700 + 9_000);
    expect(spentSince({ spentMicros: 5 }, at(23))).toBe(5);
    expect(spentSince({ spentMicros: Number.NaN, entries: [{ micros: 40 }, { micros: -1 }, null], lapsed: "x" }, at(23))).toBe(40);
    for (const nothing of [undefined, null, "limit=2", 7, {}]) expect(spentSince(nothing, at(0))).toBe(0);
  });
});
