import { expect, it } from "vitest";
import { changed, fixture, guest, missingDeck, returning } from "../../../scripts/physics9702/fixtures";
import { inventory } from "../../../scripts/physics9702/inventory";

it("counts only exact mappings and keeps unmapped questions visible", () => {
  const report = inventory(fixture);
  expect(report).toEqual(inventory(structuredClone(fixture)));
  expect(Object.values(report.verifiedMcqsPerObjective)).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 0]);
  expect(report.issues).toContain("unmapped mcq/unmapped");
  for (const outline of [changed, { ...fixture.outlines[0], revision: 2 }]) {
    expect(inventory({ ...fixture, outlines: [outline] }).issues).toContain("unmapped mcq/mapped");
  }
  expect(report.livePhysicsDecks).toBe(1);
  expect(inventory(missingDeck).livePhysicsDecks).toBe(0);
  expect(guest.attempts).toHaveLength(0);
  expect(returning.attempts[0].correct).toBe(false);
});

it("identifies bad records without copying content or staff fields", () => {
  const data = structuredClone(fixture);
  data.topics[0].quickRevisionMarkdown = " ";
  data.questions[0].stem = "demo private stem";
  data.questions.push({ ...data.questions[0], id: "copy", topicSlug: "missing" });
  data.outlines[0].topics[0].points.reverse();
  Object.assign(data.decks[0], { reviewNote: "private note", cards: ["draft"] });
  const report = inventory(data);
  for (const issue of ["duplicate", "orphan", "empty", "demo", "out-of-order", "uncertain"]) {
    expect(report.issues.some(i => i.startsWith(issue))).toBe(true);
  }
  expect(JSON.stringify(report)).not.toMatch(/private|draft|Slope|Find acceleration/);
});

it("reports misplaced topics in the legacy string-sorted course", () => {
  const topics = ["2.1", "10.1", "2.10", "2.9"].map(topicId => ({
    ...fixture.topics[0], topicId, id: topicId,
  }));
  const report = inventory({ ...fixture, topics });
  expect(report.issues).toContain("out-of-order course cambridge/as-level/9702/10.1");
  expect(report.issues).toContain("out-of-order course cambridge/as-level/9702/2.9");
});
