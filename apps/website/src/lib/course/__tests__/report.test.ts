import { describe, expect, it } from "vitest";
import { courseReport, type ReportInput } from "../report";
import { entry, LEGACY_2_1_MARKDOWN, legacyRows } from "./fixtures";

// Shaped like the local development database in Phase 0.
const guideChapters = entry.associations.routes
  .map((r) => r.chapterSlug)
  .filter((slug, i, all) => all.indexOf(slug) === i)
  .map((slug) => ({ slug: slug === "d-c-circuits" ? "dc-circuits" : slug, title: slug }))
  .concat([{ slug: "motion-in-a-circle", title: "12. Motion in a circle" }]);

const input: ReportInput = {
  legacyTopics: [
    ...legacyRows,
    { ...legacyRows[0], topicId: "1.9", slug: "stray", title: "Stray topic" },
  ],
  bodies: {
    "2.1": {
      detailedNotesMarkdown: `${LEGACY_2_1_MARKDOWN}\n\n### Terminal velocity\n\nSECRET_LESSON_TEXT`,
      quickRevisionMarkdown: "",
    },
  },
  guides: [
    { id: "g1", chapters: guideChapters },
    { id: "g2", chapters: guideChapters },
  ],
  unmappedQuestionsByTopic: { "1.1": 20, "1.2": 25, "1.3": 20, "1.4": 20 },
  approvedOutlines: [
    { id: "o1", board: "CAIE", level: "AS", code: "9702", years: "2025-2027", revision: 1 },
    { id: "o2", board: "CAIE", level: "AS", code: "9701", years: "2025-2027", revision: 1 },
  ],
};

const refs = (report: ReturnType<typeof courseReport>, kind: string) =>
  report.issues.filter((issue) => issue.kind === kind).map((issue) => issue.ref);

describe("staff mapping report", () => {
  const report = courseReport(entry, input);

  it("records unmapped legacy material without hiding it", () => {
    expect(refs(report, "legacy-topic-unmatched")).toEqual(["physical-quantities-and-units/stray"]);
    expect(refs(report, "heading-unmapped")).toEqual(["2.1"]);
    expect(report.issues.find((i) => i.kind === "heading-unmapped")?.detail).toBe("Terminal velocity");
    expect(refs(report, "questions-unmapped")).toEqual(["1.1", "1.2", "1.3", "1.4"]);
    expect(refs(report, "quick-revision-missing")).toEqual(["2.1"]);
  });

  it("flags the chapter guide's duplicate documents and slug mismatch", () => {
    expect(refs(report, "guide-duplicate")).toEqual(["9702"]);
    expect(refs(report, "guide-slug-mismatch")).toEqual(["10"]);
    expect(refs(report, "guide-chapter-unknown")).toEqual(["motion-in-a-circle"]);
  });

  it("keeps the approved outline unlinked until it is frozen for this edition", () => {
    expect(refs(report, "outline-not-snapshotted")).toEqual(["CAIE AS 2025-2027 r1"]);
  });

  it("says what still needs review and transcription", () => {
    const asTopicIds = entry.edition.chapters
      .filter((c) => c.stage === "as")
      .flatMap((c) => c.topics.map((t) => t.id));
    // All 32 AS topics now have unapproved points; 2.1 also has a proposed lesson plan.
    const expectedReviewPending = [
      "cambridge/physics/9702/2025-2027",
      ...asTopicIds.flatMap((id) => (id === "2.1" ? ["2.1", "2.1"] : [id])),
    ];
    expect(refs(report, "review-pending")).toEqual(expectedReviewPending);
    expect(report.counts["points-not-transcribed"]).toBe(44);
    expect(report.counts["topic-without-lesson"]).toBe(44);
    expect(report.counts["route-without-lesson"]).toBe(0);
    expect(report.counts["point-uncovered"]).toBe(0);
  });

  it("is deterministic and carries no lesson text", () => {
    const shuffled = courseReport(entry, {
      ...input,
      legacyTopics: [...input.legacyTopics].reverse(),
      guides: [...input.guides].reverse(),
    });
    expect(shuffled).toEqual(report);
    expect(JSON.stringify(report)).not.toContain("SECRET_LESSON_TEXT");
  });

  it("shows a published route that lost its record", () => {
    const missing = courseReport(entry, {
      ...input,
      legacyTopics: legacyRows.filter((row) => row.topicId !== "2.1"),
      bodies: { "2.1": null },
    });
    expect(refs(missing, "route-without-lesson")).toEqual(["2.1"]);
    expect(missing.lessons[0].url).toBeNull();
  });
});
