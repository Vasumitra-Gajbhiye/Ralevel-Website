// Audit A14 of the independent Phase 7.5 audit: two requests at once, one of
// which empties the store while the other waits for the database. No timers
// and no real database: each read is a promise the test settles by hand, so the
// order of events is fixed and the same on every run.
import { describe, expect, it } from "vitest";
import { createBodyCache } from "../body-cache";

type Want = { key: string };
const want = (...keys: string[]): Want[] => keys.map((key) => ({ key }));
const text = (keys: readonly Want[]) => keys.map(({ key }) => ({ key, body: `text of ${key}` }));

/** A database read that waits until the test lets it answer. */
function slowRead() {
  const asked: string[][] = [];
  const release: (() => void)[] = [];
  const read = (missing: readonly Want[]) => {
    asked.push(missing.map((m) => m.key));
    return new Promise<{ key: string; body: string }[]>((resolve) => release.push(() => resolve(text(missing))));
  };
  return { read, asked, release };
}

/** The store as it was before the correction: shared, and read back after the wait. Kept here to show what went wrong. */
function asItWas(max: number) {
  const kept = new Map<string, string>();
  return async (wanted: readonly Want[], fetch: (missing: readonly Want[]) => Promise<{ key: string; body: string }[]>) => {
    let missing = wanted.filter((w) => !kept.has(w.key));
    if (missing.length) {
      if (kept.size + missing.length > max) {
        kept.clear();
        missing = [...wanted];
      }
      for (const { key, body } of await fetch(missing)) kept.set(key, body);
    }
    return wanted.map((w) => kept.get(w.key));
  };
}

describe("text kept between requests", () => {
  it("is read once, and held for the next request", async () => {
    const cache = createBodyCache<string>(10);
    const { read, asked, release } = slowRead();
    const first = cache.collect(want("a", "b"), read);
    release[0]();
    expect([...(await first)]).toEqual([["a", "text of a"], ["b", "text of b"]]);
    const second = cache.collect(want("a", "b", "c"), read);
    release[1]();
    expect((await second).get("c")).toBe("text of c");
    // Only what was not held was asked for again.
    expect(asked).toEqual([["a", "b"], ["c"]]);
    expect(cache.size()).toBe(3);
    // Nothing to fetch means nothing is asked.
    expect([...(await cache.collect(want("a"), read)).keys()]).toEqual(["a"]);
    expect(asked).toHaveLength(2);
  });

  it("the old store lost text when another request emptied it during the wait", async () => {
    const collect = asItWas(3);
    const { read, release } = slowRead();
    const warm = collect(want("a", "b"), read);
    release[0]();
    await warm;
    // Request 1 holds a and b, and waits for c.
    const one = collect(want("a", "b", "c"), read);
    // Request 2 needs room, so it empties the store, and waits too.
    const two = collect(want("x", "y"), read);
    release[2]();
    await two;
    release[1]();
    // Request 1 comes back to a store without a and b.
    expect(await one).toEqual([undefined, undefined, "text of c"]);
  });

  it("each request keeps its own copy, so an emptied store loses nothing", async () => {
    const cache = createBodyCache<string>(3);
    const { read, release } = slowRead();
    const warm = cache.collect(want("a", "b"), read);
    release[0]();
    await warm;
    const one = cache.collect(want("a", "b", "c"), read);
    const two = cache.collect(want("x", "y"), read);
    release[2]();
    expect([...(await two).keys()]).toEqual(["x", "y"]);
    release[1]();
    expect([...(await one)]).toEqual([["a", "text of a"], ["b", "text of b"], ["c", "text of c"]]);
    // The store holds the last request that filled it, and never more than one request beyond its limit.
    expect(cache.size()).toBe(3);
  });

  it("holds for many requests in every order of answering", async () => {
    for (const order of [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]]) {
      const cache = createBodyCache<string>(4);
      const { read, release } = slowRead();
      const sets = [want("a", "b", "c"), want("c", "d", "e"), want("f", "g", "h", "i", "j"), want("a", "j")];
      const loads = sets.map((set) => cache.collect(set, read));
      for (const i of order) release[i]();
      const results = await Promise.all(loads);
      results.forEach((mine, i) => expect([...mine], `order ${order.join("")}, request ${i}`).toEqual(sets[i].map(({ key }) => [key, `text of ${key}`])));
      expect(cache.size()).toBeLessThanOrEqual(5);
    }
  });

  it("holds one request that is larger than its limit, and replaces it with the next", async () => {
    const cache = createBodyCache<string>(2);
    const { read, asked, release } = slowRead();
    const big = cache.collect(want("a", "b", "c"), read);
    release[0]();
    expect((await big).size).toBe(3);
    expect(cache.size()).toBe(3);
    // The same course again reads nothing.
    await cache.collect(want("a", "b", "c"), read);
    expect(asked).toHaveLength(1);
    // One more text: only that one is read, and the store starts again from this request.
    const next = cache.collect(want("a", "b", "c", "d"), read);
    release[1]();
    expect((await next).size).toBe(4);
    expect(asked[1]).toEqual(["d"]);
    expect(cache.size()).toBe(4);
  });

  it("refuses to build from a gap, and says which text is missing", async () => {
    const cache = createBodyCache<string>(10);
    await expect(cache.collect(want("a", "b"), async () => [{ key: "a", body: "text of a" }])).rejects.toThrow(/missing for 1 revision\(s\), such as b/);
    // A read that fails is the caller's error, and nothing half-read is kept.
    await expect(cache.collect(want("z"), async () => Promise.reject(new Error("database away")))).rejects.toThrow("database away");
    expect(cache.size()).toBe(1);
  });
});
