import { describe, expect, it } from "vitest";
import { checkTally } from "../practice/check-tally";
import type { PracticeSession } from "../practice/session";
import { isReadingPart, parseParts, resumePart } from "../reading-part";

const goals = [
  { id: "area-and-direction", title: "Area when the direction changes" },
  { id: "velocity-and-position", title: "Moving backwards isn’t being behind" },
];
const saved = { topicId: "2.1", section: "motion-graphs", part: "velocity-and-position", at: 1 };

describe("the part of a section to continue from", () => {
  it("is the part reached, when it belongs to the saved section and the notes still have it", () => {
    expect(resumePart(saved, { topicId: "2.1", section: "motion-graphs" }, goals)).toEqual(goals[1]);
  });

  it("falls back to the section when the part has gone, or was reached somewhere else", () => {
    expect(resumePart({ ...saved, part: "removed-part" }, { topicId: "2.1", section: "motion-graphs" }, goals)).toBeNull();
    expect(resumePart(saved, { topicId: "2.1", section: "equations" }, goals)).toBeNull();
    expect(resumePart(saved, { topicId: "3.1", section: "motion-graphs" }, goals)).toBeNull();
    expect(resumePart(undefined, { topicId: "2.1", section: "motion-graphs" }, goals)).toBeNull();
    // A section written before parts has none to return to.
    expect(resumePart(saved, { topicId: "2.1", section: "motion-graphs" }, [])).toBeNull();
  });

  it("drops anything stored that isn’t a part: a link, a script, the wrong shape", () => {
    expect(isReadingPart(saved)).toBe(true);
    for (const bad of [null, "x", [], { ...saved, part: "https://example.com" }, { ...saved, part: "a b" }, { ...saved, section: "<script>" }, { ...saved, at: "now" }, { ...saved, topicId: 2.1 }]) {
      expect(isReadingPart(bad), JSON.stringify(bad)).toBe(false);
    }
    expect(parseParts(JSON.stringify({ a: saved, b: { part: "x" }, c: null }))).toEqual({ a: saved });
    expect(parseParts("not json")).toEqual({});
    expect(parseParts(JSON.stringify([saved]))).toEqual({});
    expect(parseParts(null)).toEqual({});
  });
});

describe("how many of a section’s checks have an answer", () => {
  const check = (id: string, revision: number, answered: boolean, extra = false) =>
    ({
      items: [
        { ref: { id, revision, order: [] }, ...(answered && { attempt: { correct: false } }) },
        ...(extra ? [{ ref: { id: "other", revision: 1, order: [] }, retryOf: id, attempt: { correct: true } }] : []),
      ],
    }) as unknown as PracticeSession;
  const checks = [
    { place: "c/2.1#s/a", id: "a", revision: 1 },
    { place: "c/2.1#s/b", id: "b", revision: 2 },
    { place: "c/2.1#s/c", id: "c", revision: 1 },
  ];

  it("counts a first answer, right or wrong, and nothing else", () => {
    expect(checkTally({}, checks)).toBe(0);
    expect(checkTally({ "c/2.1#s/a": check("a", 1, true), "c/2.1#s/b": check("b", 2, false) }, checks)).toBe(1);
    // An extra question after a miss is still one check answered.
    expect(checkTally({ "c/2.1#s/a": check("a", 1, true, true) }, checks)).toBe(1);
    // A check from another section isn't this section's.
    expect(checkTally({ "c/2.1#other/z": check("z", 1, true) }, checks)).toBe(0);
  });

  it("doesn’t count an answer to an older version of the question", () => {
    expect(checkTally({ "c/2.1#s/b": check("b", 1, true) }, checks)).toBe(0);
    expect(checkTally({ "c/2.1#s/b": check("b", 2, true) }, checks)).toBe(1);
  });
});
