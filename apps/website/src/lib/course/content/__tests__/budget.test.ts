// Phase 7.5.6b, audit A17: the spending limit and the cost record for AI
// drafting. Every figure here is made up. No AI is called and nothing is spent.
import { describe, expect, it } from "vitest";
import { charge, costLine, dollars, isClosed, isSpent, newBudget, parseBudget, PRACTICE_RATES, priceOf, reconcile, tokensOf, type Budget } from "../budget";

const RATES = { limitMicros: 2_000_000, inMicrosPerMTok: 3_000_000, outMicrosPerMTok: 15_000_000 };
const at = new Date("2026-12-22T10:00:00Z");
const entry = (step: number, inputTokens: number, outputTokens: number, reported = false) => ({ step, at, run: "run_a", taskId: "1", work: "draft" as const, usage: { inputTokens, outputTokens }, reported });

describe("the owner's setting", () => {
  it("reads a limit and two prices, in dollars", () => {
    expect(parseBudget("limit=2.00,in=3.00,out=15.00")).toEqual(RATES);
    expect(parseBudget(" out=15 , limit=0.5 , in=3 ")).toEqual({ limitMicros: 500_000, inMicrosPerMTok: 3_000_000, outMicrosPerMTok: 15_000_000 });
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

describe("checking the record", () => {
  const spent = (steps: number): Budget => Array.from({ length: steps }, (_, i) => i + 1).reduce((b, step) => charge(b, entry(step, 5000, 800)), newBudget(RATES, { madeUp: false }));

  it("matches when every step has one cost and they add up", () => {
    expect(reconcile({ steps: 3, budget: spent(3) })).toEqual({ steps: 3, entries: 3, missing: 0, total: 81_000, recorded: 81_000, estimated: 3, matches: true, over: false });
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
