import { describe, expect, it, vi } from "vitest";
import { ReviewQueue } from "../reviewQueue";
import { applyRating, type Schedule } from "../schedule";
import type { Rating } from "../session";

const HOUR = 60 * 60 * 1000;
const start = new Date("2026-01-05T10:00:00Z");
const after = (date: Date, hours: number) => new Date(date.getTime() + hours * HOUR);

/** Rates a card each time it comes due. */
const study = (...ratings: Rating[]) =>
  ratings.reduce<Schedule | null>(
    (schedule, rating) => applyRating(schedule, rating, schedule?.due ?? start),
    null,
  )!;

describe("scheduling", () => {
  it("brings forgotten cards back tomorrow, and the rest later", () => {
    expect(study("forgot").interval).toBe(1);
    expect(study("almost").interval).toBe(2);
    expect(study("got_it").interval).toBe(3);
    expect(study("got_it")).toMatchObject({ lastReview: start, due: after(start, 72), reps: 1 });
  });

  it("waits longer each time a card is recalled, up to about 180 days", () => {
    const gaps = [1, 2, 3, 4, 5, 6].map(
      (n) => study(...Array<Rating>(n).fill("got_it")).interval,
    );
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    // "Got it" always waits a day longer than "Almost", so it can pass the cap.
    expect(gaps.at(-1)).toBe(181);
    expect(study("got_it", "got_it", "got_it", "forgot").interval).toBeLessThan(gaps[2]);
  });

  it("ignores a rating that was already counted, or an older one", () => {
    const first = study("got_it");
    expect(applyRating(first, "got_it", start)).toBe(first);
    expect(applyRating(first, "forgot", after(start, -1))).toBe(first);
  });

  it("ignores a second look on the same day, unless the card was forgotten", () => {
    const first = study("got_it");
    expect(applyRating(first, "got_it", after(start, 2))).toBe(first);
    const forgot = applyRating(first, "forgot", after(start, 2));
    expect(forgot.interval).toBeLessThan(first.interval);
    const tomorrow = study("forgot");
    expect(applyRating(tomorrow, "forgot", after(start, 2))).toBe(tomorrow);
    expect(applyRating(tomorrow, "got_it", after(start, 2))).toBe(tomorrow);
  });
});

describe("review queue", () => {
  const review = (n: number) => ({
    deckId: "a".repeat(24),
    cardId: String(n),
    rating: "got_it" as const,
    at: n,
  });

  it("keeps ratings until they're saved", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(true);
    const queue = new ReviewQueue(send);
    queue.add(review(1));
    expect(await queue.flush()).toBe(false);
    expect(queue.pending).toBe(true);
    queue.add(review(2));
    expect(await queue.flush()).toBe(true);
    expect(send).toHaveBeenLastCalledWith([review(1), review(2)]);
    expect(queue.pending).toBe(false);
    await queue.flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("sends one batch at a time, 50 ratings at most", async () => {
    let active = 0;
    const sizes: number[] = [];
    const queue = new ReviewQueue(async (reviews) => {
      expect(++active).toBe(1);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--;
      sizes.push(reviews.length);
      return true;
    });
    for (let i = 1; i <= 120; i++) queue.add(review(i));
    expect(await Promise.all([queue.flush(), queue.flush(), queue.flush()])).toEqual([
      true,
      true,
      true,
    ]);
    expect(sizes).toEqual([50, 50, 20]);
  });

  it("sends everything at once when the page closes, without dropping it", async () => {
    const send = vi.fn().mockResolvedValue(true);
    const queue = new ReviewQueue(send);
    for (let i = 1; i <= 60; i++) queue.add(review(i));
    queue.flushNow();
    expect(send).toHaveBeenCalledTimes(2);
    await queue.flush();
    expect(send).toHaveBeenCalledTimes(4);
  });
});
