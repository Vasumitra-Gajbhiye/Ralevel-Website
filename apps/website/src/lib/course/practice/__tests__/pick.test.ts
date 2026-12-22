import { describe, expect, it } from "vitest";
import { MAX_REVIEW, pickLike, pickReview, pickSet, pickSimilar, shuffle } from "../pick";
import type { QuestionSummary } from "../types";
import { seeded } from "./helpers";

let n = 0;
const q = (section: string, skill: string, extra: Partial<QuestionSummary> = {}): QuestionSummary => ({
  id: extra.id ?? `q${++n}-${skill}`,
  revision: 1,
  topicId: "2.1",
  section,
  skill,
  format: "number",
  check: false,
  reserve: false,
  ...extra,
});
const ids = (picked: { question: QuestionSummary }[]) => picked.map((p) => p.question.id);

/** Four sections, two ideas each, three questions per idea. */
const big = ["a", "b", "c", "d"].flatMap((s) => ["x", "y"].flatMap((k) => [1, 2, 3].map((i) => q(s, `${s}-${k}`, { id: `${s}-${k}-${i}` }))));
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

describe("shuffle", () => {
  it("is a permutation that leaves the input alone", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, seeded(3));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
    expect(shuffle(input, seeded(3))).toEqual(out);
  });
});

describe("pickSet", () => {
  it("never repeats a question inside one set", () => {
    for (const seed of SEEDS) {
      const picked = ids(pickSet(big, { count: 10, seen: [] }, seeded(seed)));
      expect(new Set(picked).size, `seed ${seed}`).toBe(picked.length);
      expect(picked).toHaveLength(10);
    }
  });

  it("is repeatable for one seed", () => {
    expect(pickSet(big, { count: 5, seen: [] }, seeded(9))).toEqual(pickSet(big, { count: 5, seen: [] }, seeded(9)));
  });

  it("never pads: three available questions make a set of three", () => {
    const three = big.slice(0, 3);
    expect(pickSet(three, { count: 5, seen: [] }, seeded(1))).toHaveLength(3);
    expect(pickSet(big, { count: 20, seen: big.slice(3).map((x) => x.id) }, seeded(1))).toHaveLength(3);
    expect(pickSet(big, { count: 100, seen: [] }, seeded(1))).toHaveLength(big.length);
  });

  it("gives back nothing when nothing is left, or nothing is asked for", () => {
    expect(pickSet([], { count: 5, seen: [] }, seeded(1))).toEqual([]);
    expect(pickSet(big, { count: 5, seen: big.map((x) => x.id) }, seeded(1))).toEqual([]);
    expect(pickSet(big, { count: 0, seen: [] }, seeded(1))).toEqual([]);
  });

  it("takes turns between sections, then between ideas", () => {
    for (const seed of SEEDS) {
      const four = pickSet(big, { count: 4, seen: [] }, seeded(seed)).map((p) => p.question.section);
      expect(new Set(four).size, `seed ${seed}`).toBe(4);
      const eight = pickSet(big, { count: 8, seen: [] }, seeded(seed)).map((p) => p.question);
      for (const section of ["a", "b", "c", "d"]) {
        const skills = eight.filter((x) => x.section === section).map((x) => x.skill);
        expect(new Set(skills).size, `seed ${seed} ${section}`).toBe(2);
      }
    }
  });

  it("does not test one idea five times when others exist", () => {
    const pool = [...Array.from({ length: 6 }, () => q("a", "only")), q("a", "other"), q("b", "third")];
    for (const seed of SEEDS) {
      const skills = new Set(pickSet(pool, { count: 3, seen: [] }, seeded(seed)).map((p) => p.question.skill));
      expect(skills.size, `seed ${seed}`).toBe(3);
    }
  });

  it("returns the chosen questions in lesson order, marked new", () => {
    const picked = pickSet(big, { count: 6, seen: [] }, seeded(5));
    const order = ids(picked).map((id) => big.findIndex((x) => x.id === id));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(picked.every((p) => p.seen === "new")).toBe(true);
  });

  it("uses lesson checks last", () => {
    const pool = ["a", "b"].flatMap((s) => ["x", "y"].flatMap((k) => [q(s, `${s}${k}`), q(s, `${s}${k}`), q(s, `${s}${k}`, { check: true })]));
    const nonCheck = pool.filter((x) => !x.check).length;
    for (const seed of SEEDS) {
      expect(pickSet(pool, { count: nonCheck, seen: [] }, seeded(seed)).some((p) => p.question.check), `seed ${seed}`).toBe(false);
      expect(pickSet(pool, { count: nonCheck + 1, seen: [] }, seeded(seed)).filter((p) => p.question.check)).toHaveLength(1);
    }
  });

  it("keeps a lesson check back even when it is the only fresh question on its idea", () => {
    const pool = [q("a", "lone", { id: "check", check: true }), q("a", "full", { id: "f1" }), q("a", "full", { id: "f2" })];
    for (const seed of SEEDS) {
      expect(ids(pickSet(pool, { count: 2, seen: [] }, seeded(seed))).sort(), `seed ${seed}`).toEqual(["f1", "f2"]);
    }
  });

  it("leaves out what was seen, even when asked for repeats", () => {
    const seen = big.slice(0, 20).map((x) => x.id);
    for (const repeats of [false, true]) {
      const picked = pickSet(big, { count: 10, seen, repeats }, seeded(2));
      expect(picked.some((p) => seen.includes(p.question.id))).toBe(false);
      expect(picked.every((p) => p.seen === "new")).toBe(true);
    }
  });

  it("offers repeats only when asked, and only once nothing is new", () => {
    const all = big.map((x) => x.id);
    expect(pickSet(big, { count: 5, seen: all }, seeded(1))).toEqual([]);
    expect(pickSet(big, { count: 5, seen: all, repeats: false }, seeded(1))).toEqual([]);
    const again = pickSet(big, { count: 5, seen: all, repeats: true }, seeded(1));
    expect(again).toHaveLength(5);
    expect(again.every((p) => p.seen === "repeat")).toBe(true);
  });

  it("repeats the question answered longest ago first", () => {
    const pool = ["one", "two", "three", "four"].map((id) => q("a", "same", { id }));
    const seen = ["three", "one", "four", "two"];
    for (const seed of SEEDS) {
      expect(ids(pickSet(pool, { count: 2, seen, repeats: true }, seeded(seed))).sort(), `seed ${seed}`).toEqual(["one", "three"]);
    }
  });

  it("repeats the oldest questions overall, even across sections", () => {
    const pool = [q("a", "x", { id: "old1" }), q("a", "x", { id: "old2" }), q("b", "y", { id: "mid" }), q("c", "z", { id: "new" })];
    const seen = ["old1", "old2", "mid", "new"];
    for (const seed of SEEDS) {
      expect(ids(pickSet(pool, { count: 2, seen, repeats: true }, seeded(seed))).sort(), `seed ${seed}`).toEqual(["old1", "old2"]);
    }
  });
});

describe("pickSimilar", () => {
  const pool = [
    q("a", "idea", { id: "now" }),
    q("a", "idea", { id: "fresh" }),
    q("a", "idea", { id: "old", check: false }),
    q("a", "idea", { id: "older" }),
    q("b", "elsewhere", { id: "other" }),
  ];

  it("offers a new question on the same idea", () => {
    for (const seed of SEEDS) {
      expect(pickSimilar(pool, "now", { seen: ["old", "older"], current: ["now"] }, seeded(seed))).toEqual({ question: pool[1], seen: "new" });
    }
  });

  it("never offers the question itself, one in the set, or another idea", () => {
    const picked = pickSimilar(pool, "now", { seen: [], current: ["now", "fresh", "old"] }, seeded(1));
    expect(picked).toEqual({ question: pool[3], seen: "new" });
  });

  it("prefers a new question to one lived through in an earlier set", () => {
    expect(pickSimilar(pool, "now", { seen: ["fresh", "old"], current: ["now"] }, seeded(1))?.question.id).toBe("older");
  });

  it("falls back to the one answered longest ago, marked as a repeat", () => {
    const picked = pickSimilar(pool, "now", { seen: ["fresh", "older", "old"], current: ["now"] }, seeded(1));
    expect(picked).toEqual({ question: pool[1], seen: "repeat" });
  });

  it("uses a lesson check only after the others", () => {
    const withCheck = [q("a", "idea", { id: "now" }), q("a", "idea", { id: "lesson", check: true }), q("a", "idea", { id: "plain" })];
    for (const seed of SEEDS) expect(pickSimilar(withCheck, "now", { seen: [], current: ["now"] }, seeded(seed))?.question.id).toBe("plain");
  });

  it("is null when nothing else is on the idea, or the question is unknown", () => {
    expect(pickSimilar(pool, "other", { seen: [], current: [] }, seeded(1))).toBeNull();
    expect(pickSimilar(pool, "now", { seen: [], current: ["now", "fresh", "old", "older"] }, seeded(1))).toBeNull();
    expect(pickSimilar(pool, "missing", { seen: [], current: [] }, seeded(1))).toBeNull();
    expect(pickSimilar([], "now", { seen: [], current: [] }, seeded(1))).toBeNull();
  });
});

describe("pickLike", () => {
  const pool = [q("a", "i", { id: "i1" }), q("a", "i", { id: "i2" }), q("a", "j", { id: "j1" }), q("b", "k", { id: "k1" }), q("b", "k", { id: "k2" })];

  it("practises the missed ideas with new questions only", () => {
    for (const seed of SEEDS) {
      const picked = pickLike(pool, ["i1", "k1"], { seen: [], count: 5 }, seeded(seed));
      expect(ids(picked).sort(), `seed ${seed}`).toEqual(["i2", "k2"]);
      expect(picked.every((p) => p.seen === "new")).toBe(true);
    }
  });

  it("goes back over an idea with no new questions left, and says so", () => {
    expect(pickLike(pool, ["i1"], { seen: ["i2", "i1"], count: 5 }, seeded(1))).toMatchObject([{ question: { id: "i2" }, seen: "repeat" }]);
    // The only question on its idea.
    expect(pickLike(pool, ["j1"], { seen: ["j1"], count: 5 }, seeded(1))).toMatchObject([{ question: { id: "j1" }, seen: "repeat" }]);
    expect(pickLike(pool, ["j1"], { seen: [], count: 5 }, seeded(1))).toMatchObject([{ question: { id: "j1" }, seen: "repeat" }]);
    expect(pickLike(pool, ["nope"], { seen: [], count: 5 }, seeded(1))).toEqual([]);
  });
});

describe("pickReview", () => {
  const pool = [
    q("a", "area", { id: "area-1" }),
    q("a", "area", { id: "area-2" }),
    q("a", "area", { id: "area-reserve", reserve: true }),
    q("a", "slope", { id: "slope-1" }),
    q("a", "slope", { id: "slope-reserve", reserve: true }),
    q("b", "units", { id: "units-1" }),
    q("b", "units", { id: "units-2" }),
  ];

  it("takes the question kept back first, whichever order the pool is in", () => {
    for (const seed of SEEDS) {
      const picked = pickReview(pool, ["area", "slope"], { seen: [], count: 5 }, seeded(seed));
      expect(ids(picked), `seed ${seed}`).toEqual(["area-reserve", "slope-reserve"]);
      expect(picked.every((p) => p.seen === "new")).toBe(true);
    }
    expect(ids(pickReview([...pool].reverse(), ["area"], { seen: [], count: 5 }, seeded(1)))).toEqual(["area-reserve"]);
  });

  it("gives one question for each idea, in the order asked", () => {
    for (const seed of SEEDS) {
      const picked = pickReview(pool, ["units", "area", "slope"], { seen: [], count: 5 }, seeded(seed));
      expect(picked.map((p) => p.question.skill), `seed ${seed}`).toEqual(["units", "area", "slope"]);
    }
  });

  it("falls back to an ordinary question once the one kept back has been seen", () => {
    for (const seed of SEEDS) {
      expect(ids(pickReview(pool, ["area"], { seen: ["area-reserve"], count: 5 }, seeded(seed)))[0]).toMatch(/^area-[12]$/);
    }
  });

  it("is a question never seen, and nothing for an idea with none left", () => {
    expect(pickReview(pool, ["area"], { seen: ["area-1", "area-2", "area-reserve"], count: 5 }, seeded(1))).toEqual([]);
    const picked = pickReview(pool, ["area", "slope", "units"], { seen: ["area-reserve", "area-1", "area-2", "slope-1"], count: 5 }, seeded(1));
    expect(picked.map((p) => p.question.skill)).toEqual(["slope", "units"]);
    expect(ids(picked)[0]).toBe("slope-reserve");
    for (const p of picked) expect(["area-reserve", "area-1", "area-2", "slope-1"]).not.toContain(p.question.id);
  });

  it("skips an idea with nothing new left, and still checks the others", () => {
    const seen = ["area-1", "area-2", "area-reserve"];
    expect(ids(pickReview(pool, ["area", "slope"], { seen, count: 5 }, seeded(1)))).toEqual(["slope-reserve"]);
  });

  it("leaves the question kept back alone when practising early", () => {
    for (const seed of SEEDS) {
      const picked = pickReview(pool, ["area", "slope", "units"], { seen: [], count: 5, early: true }, seeded(seed));
      expect(picked.every((p) => !p.question.reserve), `seed ${seed}`).toBe(true);
      expect(picked.map((p) => p.question.skill), `seed ${seed}`).toEqual(["area", "slope", "units"]);
    }
  });

  it("gives nothing early for an idea whose only new question is the one kept back", () => {
    expect(pickReview(pool, ["slope"], { seen: ["slope-1"], count: 5, early: true }, seeded(1))).toEqual([]);
    expect(ids(pickReview(pool, ["slope"], { seen: ["slope-1"], count: 5 }, seeded(1)))).toEqual(["slope-reserve"]);
  });

  describe("a repeat, for an idea with nothing new left", () => {
    const all = ["area-2", "area-reserve", "area-1"];

    it("is never given unless it was asked for", () => {
      expect(pickReview(pool, ["area"], { seen: all, count: 5 }, seeded(1))).toEqual([]);
      expect(pickReview(pool, ["area"], { seen: all, count: 5, early: true }, seeded(1))).toEqual([]);
    });

    it("is never given while any question on the idea is new, the one kept back included", () => {
      for (const seed of SEEDS) {
        // The reserve is new: asking for repeats changes nothing.
        const kept = pickReview(pool, ["area"], { seen: ["area-1", "area-2"], count: 5, repeats: true }, seeded(seed));
        expect(kept, `seed ${seed}`).toEqual([{ question: expect.objectContaining({ id: "area-reserve" }), seen: "new" }]);
        const one = pickReview(pool, ["area"], { seen: ["area-reserve", "area-1"], count: 5, repeats: true }, seeded(seed));
        expect(one, `seed ${seed}`).toEqual([{ question: expect.objectContaining({ id: "area-2" }), seen: "new" }]);
      }
      // Practising early leaves the reserve alone, and still gives no repeat while it is unanswered.
      expect(pickReview(pool, ["area"], { seen: ["area-1", "area-2"], count: 5, early: true, repeats: true }, seeded(1))).toEqual([]);
    });

    it("is the question answered longest ago, and is marked as a repeat", () => {
      for (const seed of SEEDS) {
        const picked = pickReview(pool, ["area"], { seen: all, count: 5, repeats: true }, seeded(seed));
        expect(picked, `seed ${seed}`).toEqual([{ question: expect.objectContaining({ id: "area-2" }), seen: "repeat" }]);
      }
      const later = pickReview(pool, ["area"], { seen: ["area-reserve", "area-1", "area-2"], count: 5, repeats: true }, seeded(1));
      expect(ids(later)).toEqual(["area-reserve"]);
      expect(later[0].seen).toBe("repeat");
    });

    it("is decided idea by idea: new where there is one, a repeat only where there isn't", () => {
      const picked = pickReview(pool, ["area", "slope", "units"], { seen: [...all, "slope-1"], count: 5, repeats: true }, seeded(1));
      expect(picked.map((p) => [p.question.id, p.seen])).toEqual([
        ["area-2", "repeat"],
        ["slope-reserve", "new"],
        [expect.stringMatching(/^units-[12]$/), "new"],
      ]);
    });
  });

  it("stops at the count, keeping the first ideas asked for", () => {
    expect(ids(pickReview(pool, ["area", "slope", "units"], { seen: [], count: 2 }, seeded(1)))).toEqual(["area-reserve", "slope-reserve"]);
    expect(pickReview(pool, ["area", "slope", "units"], { seen: [], count: 0 }, seeded(1))).toEqual([]);
    expect(MAX_REVIEW).toBeGreaterThan(0);
  });

  it("ignores ideas the pool doesn't have, and leaves the pool alone", () => {
    const copy = [...pool];
    expect(pickReview(pool, ["nope"], { seen: [], count: 5 }, seeded(1))).toEqual([]);
    expect(pickReview([], ["area"], { seen: [], count: 5 }, seeded(1))).toEqual([]);
    expect(pickReview(pool, [], { seen: [], count: 5 }, seeded(1))).toEqual([]);
    expect(pool).toEqual(copy);
  });

  it("uses a question from the lesson only when nothing else is new", () => {
    const lesson = [q("a", "idea", { id: "in-lesson", check: true }), q("a", "idea", { id: "plain" })];
    for (const seed of SEEDS) expect(ids(pickReview(lesson, ["idea"], { seen: [], count: 5 }, seeded(seed)))).toEqual(["plain"]);
    expect(ids(pickReview(lesson, ["idea"], { seen: ["plain"], count: 5 }, seeded(1)))).toEqual(["in-lesson"]);
  });
});

describe("questions kept back", () => {
  const reserved = [
    q("a", "i", { id: "i1" }),
    q("a", "i", { id: "i2" }),
    q("a", "i", { id: "i-reserve", reserve: true }),
    q("a", "j", { id: "j-reserve", reserve: true }),
    q("b", "k", { id: "k1" }),
    q("b", "k", { id: "k-reserve", reserve: true }),
  ];
  const kept = ["i-reserve", "j-reserve", "k-reserve"];

  it("never come out of an ordinary set, however many are asked for", () => {
    for (const seed of SEEDS) {
      expect(ids(pickSet(reserved, { count: 20, seen: [] }, seeded(seed))).filter((id) => kept.includes(id)), `seed ${seed}`).toEqual([]);
      expect(ids(pickSet(reserved, { count: 20, seen: [], repeats: true }, seeded(seed))).filter((id) => kept.includes(id))).toEqual([]);
      // Even when everything else was seen and repeats are on.
      const again = pickSet(reserved, { count: 20, seen: ["i1", "i2", "k1"], repeats: true }, seeded(seed));
      expect(ids(again).filter((id) => kept.includes(id))).toEqual([]);
      expect(again.every((p) => p.seen === "repeat")).toBe(true);
    }
  });

  it("never come out of a similar question, even as the last one left", () => {
    for (const seed of SEEDS) {
      expect(pickSimilar(reserved, "i1", { seen: [], current: ["i1"] }, seeded(seed))?.question.id, `seed ${seed}`).toBe("i2");
      expect(pickSimilar(reserved, "i1", { seen: ["i2"], current: ["i1"] }, seeded(seed))?.question.id).toBe("i2");
    }
    expect(pickSimilar(reserved, "k1", { seen: [], current: ["k1"] }, seeded(1))).toBeNull();
    expect(pickSimilar(reserved, "j-reserve", { seen: [], current: [] }, seeded(1))).toBeNull();
  });

  it("never come out of practice like a missed question", () => {
    for (const seed of SEEDS) {
      expect(ids(pickLike(reserved, ["i1", "k1", "j-reserve"], { seen: [], count: 10 }, seeded(seed))).filter((id) => kept.includes(id))).toEqual([]);
    }
    // With only the reserve left, the missed question itself comes back instead.
    expect(pickLike(reserved, ["k1"], { seen: [], count: 10 }, seeded(1))).toMatchObject([{ question: { id: "k1" }, seen: "repeat" }]);
  });
});
