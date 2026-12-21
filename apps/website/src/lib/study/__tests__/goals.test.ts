import { describe, expect, it } from "vitest";
import { goalInputSchema } from "@/lib/validation/study";
import { DAILY_GOALS } from "../goals";

describe("goalInputSchema", () => {
  it("accepts exactly the daily goals", () => {
    for (const goal of DAILY_GOALS) expect(goalInputSchema.safeParse({ goal }).success).toBe(true);
    for (const goal of [0, 5, 25, 200, "20", null]) {
      expect(goalInputSchema.safeParse({ goal }).success).toBe(false);
    }
  });

  it("takes an optional time zone and nothing else", () => {
    expect(goalInputSchema.safeParse({ goal: 50, timeZone: "Asia/Tokyo" }).success).toBe(true);
    expect(goalInputSchema.safeParse({ goal: 50, timeZone: "x".repeat(65) }).success).toBe(false);
    expect(goalInputSchema.safeParse({ goal: 50, extra: 1 }).success).toBe(false);
  });
});
