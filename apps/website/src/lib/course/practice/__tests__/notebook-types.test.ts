import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { questionBanks } from "../../questions";
import { dueDayWording, missedWording, type NotebookItem } from "../notebook-types";

const item = (over: Partial<NotebookItem> = {}): NotebookItem => ({
  skill: "signed-area",
  title: "areas on velocity–time graphs",
  topicId: "2.1",
  section: { title: "Motion graphs", href: "/learn/x" },
  status: "due",
  due: "2026-12-22",
  missedOn: "2026-12-21",
  more: true,
  explain: { title: "Area", href: "/learn/x" },
  ...over,
});

describe("missedWording", () => {
  it("says what was mixed up, and when", () => {
    expect(missedWording(item({ mixUp: "mixed up distance and displacement" }), "2026-12-22")).toBe("You mixed up distance and displacement yesterday.");
    expect(missedWording(item(), "2026-12-24")).toBe("You missed a question on areas on velocity–time graphs on 21 December.");
  });

  it("puts the day first when the mix-up is long", () => {
    const text = missedWording(item({ mixUp: "used the gradient where the area was needed" }), "2026-12-22");
    expect(text).toBe("Yesterday, you used the gradient where the area was needed.");
  });

  it("has a past-tense phrase for every mix-up a question can show", () => {
    for (const { said } of questionBanks("cambridge/physics/9702/2025-2027").flatMap((bank) => bank.misconceptions)) {
      expect(said).toMatch(/^(mixed|took|used|slipped|read|found|lost|squared|divided|chose|thought) /);
      expect(said).not.toMatch(/[.!]$/);
    }
  });
});

it("says when a check is due", () => {
  expect(dueDayWording("2026-12-22", "2026-12-22")).toBe("now");
  expect(dueDayWording("2026-12-22", "2026-12-21")).toBe("tomorrow");
  expect(dueDayWording("2027-01-01", "2026-12-30")).toBe("in 2 days");
});
