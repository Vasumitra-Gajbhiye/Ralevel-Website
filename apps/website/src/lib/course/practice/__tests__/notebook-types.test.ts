import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { questionBanks } from "../../questions";
import { dueDayWording, missedWording, nextCheck, type NotebookItem } from "../notebook-types";
import { MAX_REVIEW } from "../pick";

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

describe("nextCheck", () => {
  const TODAY = "2026-12-22";
  const sign = item({ skill: "acceleration-sign", title: "the sign of an acceleration", mixUp: "took a negative acceleration to mean slowing down" });
  const others = ["convert-units", "tangent", "measure-g"].map((skill) => item({ skill, title: skill }));

  it("is nothing when nothing is due", () => {
    expect(nextCheck([], TODAY)).toBeNull();
    expect(nextCheck([item({ status: "later" }), item({ status: "gap" }), item({ status: "cleared" })], TODAY)).toBeNull();
  });

  it("names the one idea, and offers one question", () => {
    expect(nextCheck([sign], TODAY)).toMatchObject({
      title: "Review the sign of an acceleration",
      why: "Yesterday, you took a negative acceleration to mean slowing down.",
      scope: null,
      action: "Try a new question",
      opens: "One new question on this idea.",
      waiting: 0,
    });
  });

  it("names the first idea and counts the others, without giving its mistake as the reason for theirs", () => {
    const check = nextCheck([sign, ...others], TODAY)!;
    expect(check.title).toBe("Review the sign of an acceleration");
    expect(check.scope).toBe("3 other ideas due");
    expect(check.action).toBe("Check 4 ideas");
    expect(check.opens).toBe("One new question on each of the 4.");
    // The reason is the first idea's own. No sentence joins it to the count.
    expect(check.why).toContain("negative acceleration");
    expect(check.why).not.toMatch(/each|ideas|\d/);
    expect(`${check.scope} ${check.action} ${check.opens}`).not.toContain("acceleration");
    expect(nextCheck([sign, others[0]], TODAY)).toMatchObject({ scope: "1 other idea due", action: "Check 2 ideas" });
  });

  it("promises a question only for ideas that have a new one ready", () => {
    const mixed = [item({ status: "gap", skill: "g" }), sign, item({ status: "later", skill: "l" }), others[0], item({ status: "cleared", skill: "c" })];
    const check = nextCheck(mixed, TODAY)!;
    expect(check.batch.map((i) => i.skill)).toEqual(["acceleration-sign", "convert-units"]);
    expect(check.batch.every((i) => i.status === "due")).toBe(true);
    expect(check.action).toBe("Check 2 ideas");
    expect(check.scope).toBe("1 other idea due");
  });

  it("opens no more than one sitting, and says how many wait", () => {
    const many = Array.from({ length: MAX_REVIEW + 2 }, (_, i) => item({ skill: `s${i}`, title: `idea ${i}` }));
    const check = nextCheck(many, TODAY)!;
    expect(check.batch).toHaveLength(MAX_REVIEW);
    expect(check.action).toBe(`Check ${MAX_REVIEW} ideas`);
    expect(check.scope).toBe(`${MAX_REVIEW + 1} other ideas due`);
    expect(check.opens).toBe(`One new question on each of the first ${MAX_REVIEW}.`);
    expect(check.waiting).toBe(2);
    // The number on the button is always the number of questions that open.
    for (let n = 1; n <= MAX_REVIEW + 3; n++) {
      const c = nextCheck(many.slice(0, n), TODAY)!;
      const said = c.action.match(/\d+/)?.[0];
      expect(said ? Number(said) : 1, `${n} due`).toBe(c.batch.length);
    }
  });
});
