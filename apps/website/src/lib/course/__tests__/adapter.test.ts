import { describe, expect, it } from "vitest";
import {
  buildCourseTree,
  extractHeadings,
  flashcardLinks,
  questionPoint,
  resolveLesson,
  type OutlineCards,
} from "../adapter";
import { normalizeHeading } from "../headings";
import type { CourseEntry } from "../registry";
import { approved, entry, laterEdition, LEGACY_2_1_MARKDOWN, legacyRows, retitled } from "./fixtures";

const body = { detailedNotesMarkdown: LEGACY_2_1_MARKDOWN, quickRevisionMarkdown: "" };

describe("course tree", () => {
  it("orders chapters and topics by syllabus number, whatever the record order", () => {
    const shuffled = [...legacyRows].reverse();
    const tree = buildCourseTree(entry, shuffled, "as");
    expect(tree.stages.map((s) => s.id)).toEqual(["as"]);
    expect(tree.stages[0].chapters.map((c) => c.id)).toEqual(
      Array.from({ length: 11 }, (_, i) => String(i + 1)),
    );
    expect(tree.stages[0].chapters[9].topics.map((t) => t.id)).toEqual(["10.1", "10.2", "10.3"]);
  });

  it("builds AS, additional and full A Level pathways", () => {
    const as = buildCourseTree(entry, legacyRows, "as");
    const a2 = buildCourseTree(entry, legacyRows, "a2");
    const full = buildCourseTree(entry, legacyRows, "full");
    expect(as.counts).toMatchObject({ chapters: 11, topics: 32, lessons: 32 });
    expect(a2.counts).toMatchObject({ chapters: 14, topics: 44, lessons: 0 });
    expect(full.stages.map((s) => s.id)).toEqual(["as", "a2"]);
    expect(full.counts.topics).toBe(as.counts.topics + a2.counts.topics);
    expect(a2.stages[0].chapters[0]).toMatchObject({ id: "12", title: "Motion in a circle" });
    expect(a2.stages[0].chapters[0].topics.every((t) => t.url === null && t.lesson === "missing")).toBe(true);
  });

  it("skips a stage the edition does not have", () => {
    const asOnly = { ...entry, edition: { ...entry.edition, stages: entry.edition.stages.slice(0, 1) } };
    expect(buildCourseTree(asOnly, legacyRows, "a2").stages).toEqual([]);
    expect(buildCourseTree(asOnly, legacyRows, "full").stages.map((s) => s.id)).toEqual(["as"]);
  });

  it("accepts the flashcard board label but not a different lesson identity", () => {
    const caie = legacyRows.map((row) => ({ ...row, board: "CAIE" }));
    expect(buildCourseTree(entry, caie, "as").counts.lessons).toBe(32);

    const moved = legacyRows.map((row) => (row.topicId === "2.1" ? { ...row, slug: "suvat" } : row));
    const topic = buildCourseTree(entry, moved, "as").stages[0].chapters[1].topics[0];
    expect(topic).toMatchObject({ id: "2.1", lesson: "missing", url: null });

    const otherCode = legacyRows.map((row) => ({ ...row, code: "9701" }));
    expect(buildCourseTree(entry, otherCode, "full").counts.lessons).toBe(0);
  });

  it("links each available lesson to its canonical URL", () => {
    const topic = buildCourseTree(entry, legacyRows, "as").stages[0].chapters[1].topics[0];
    expect(topic).toMatchObject({
      id: "2.1",
      title: "Equations of motion",
      url: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion",
      points: 9,
      pointsReview: "source-checked",
    });
  });
});

describe("2.1 lesson", () => {
  it("resolves every legacy heading to a stable section", () => {
    const lesson = resolveLesson(entry, "2.1", body)!;
    expect(lesson.lessonId).toBe("cambridge/physics/9702/2025-2027/2.1");
    expect(lesson.sections.map((s) => [s.id, s.legacyHeadings])).toEqual([
      ["quantities", ["Key Quantities", "Definitions and Relationships"]],
      ["motion-graphs", ["Graphical Representation", "Determining Quantities from Graphs"]],
      ["equations", ["Equations of Uniformly Accelerated Motion", "Derivation of Equations"]],
      ["free-fall", ["Free Fall", "Experimental Determination of $g$"]],
      ["projectiles", ["Motion in Perpendicular Directions"]],
    ]);
    expect(lesson.unmappedHeadings).toEqual([]);
    expect(lesson.uncoveredPoints).toEqual([]);
    expect(lesson.unknownPoints).toEqual([]);
    expect(lesson.quickUrl).toBeNull();
  });

  it("records new or renamed legacy headings as unmapped", () => {
    const lesson = resolveLesson(entry, "2.1", {
      ...body,
      detailedNotesMarkdown: `${body.detailedNotesMarkdown}\n\n### Terminal velocity\n\n\`\`\`\n# not a heading\n\`\`\``,
    })!;
    expect(lesson.unmappedHeadings).toEqual(["Terminal velocity"]);
  });

  it("keeps anchors and point keys when titles change", () => {
    const before = resolveLesson(entry, "2.1", body)!;
    const after = resolveLesson(retitled(), "2.1", body)!;
    expect(after.title).not.toBe(before.title);
    expect(after.sections.map((s) => s.id)).toEqual(before.sections.map((s) => s.id));
    expect(after.sections.flatMap((s) => s.points.map((p) => p.key))).toEqual(
      before.sections.flatMap((s) => s.points.map((p) => p.key)),
    );
    expect(after.url).toBe(before.url);
  });

  it("is honest when the record is missing or the topic has no plan", () => {
    const missing = resolveLesson(entry, "2.1", null)!;
    expect(missing.url).toBeNull();
    expect(missing.sections).toHaveLength(5);
    const unplanned = resolveLesson(entry, "1.1", { detailedNotesMarkdown: "## SI units", quickRevisionMarkdown: "" })!;
    expect(unplanned.sections).toEqual([]);
    expect(unplanned.unmappedHeadings).toEqual(["SI units"]);
    expect(resolveLesson(entry, "99.9", body)).toBeNull();
  });

  it("normalises headings for matching only", () => {
    expect(normalizeHeading("  Experimental  Determination of $g$ ")).toBe("experimental determination of g");
    expect(extractHeadings("# One #\ntext\n~~~\n## Two\n~~~\n### Three")).toEqual(["One", "Three"]);
  });
});

describe("questions across editions", () => {
  const later = laterEdition();

  it("links a question only within its own edition", () => {
    const mapping = { course: entry.edition.key, pointId: "2.1.3", review: approved };
    expect(questionPoint(entry, mapping)).toEqual({
      key: "cambridge/physics/9702/2025-2027/as/2.1.3",
      verified: true,
    });
    // Same number, other edition: never exchanged.
    expect(questionPoint(later, mapping)).toBeNull();
    expect(questionPoint(entry, { ...mapping, course: later.edition.key })).toBeNull();
    expect(questionPoint(later, { ...mapping, course: later.edition.key })?.key).toBe(
      "cambridge/physics/9702/2028-2030/as/2.1.3",
    );
  });

  it("keeps unreviewed and unknown mappings unverified or unlinked", () => {
    expect(
      questionPoint(entry, { course: entry.edition.key, pointId: "2.1.3", review: { status: "unverified" } }),
    ).toMatchObject({ verified: false });
    expect(questionPoint(entry, { course: entry.edition.key, pointId: "2.1.10", review: approved })).toBeNull();
    expect(questionPoint(entry, null)).toBeNull();
  });
});

describe("flashcard links", () => {
  const outline: OutlineCards = {
    outlineId: "outline-1",
    revision: 3,
    years: "2025-2027",
    points: { "2.1.3": ["deck:b", "deck:a"], "2.1.5": ["deck:c"], "99.1.1": ["deck:z"], "2.1.4": [] },
  };
  const withSnapshot = (snapshot: Partial<CourseEntry["associations"]["outlineSnapshots"][number]>): CourseEntry => ({
    ...entry,
    associations: {
      ...entry.associations,
      outlineSnapshots: [
        {
          outlineId: "outline-1",
          revision: 3,
          years: "2025-2027",
          sourceUrl: entry.edition.source.syllabusUrl,
          review: approved,
          ...snapshot,
        },
      ],
    },
  });

  it("links nothing without an approved snapshot", () => {
    expect(flashcardLinks(entry, [outline]).size).toBe(0);
    expect(flashcardLinks(withSnapshot({ review: { status: "unverified" } }), [outline]).size).toBe(0);
  });

  it("links cards through a snapshot at the frozen revision, for edition points only", () => {
    const links = flashcardLinks(withSnapshot({}), [outline]);
    expect(Object.fromEntries(links)).toEqual({
      "cambridge/physics/9702/2025-2027/as/2.1.3": ["deck:a", "deck:b"],
      "cambridge/physics/9702/2025-2027/as/2.1.5": ["deck:c"],
    });
  });

  it("drops links when the outline is resubmitted or belongs to other years", () => {
    expect(flashcardLinks(withSnapshot({}), [{ ...outline, revision: 4 }]).size).toBe(0);
    expect(flashcardLinks(withSnapshot({}), [{ ...outline, years: "2028-2030" }]).size).toBe(0);
    expect(flashcardLinks(withSnapshot({ years: "2028-2030" }), [{ ...outline, years: "2028-2030" }]).size).toBe(0);
  });

  it("drops a withdrawn card's link", () => {
    // getSubjectPointCards omits cards that are withdrawn or no longer exactly as tagged.
    const withdrawn = { ...outline, points: { ...outline.points, "2.1.5": [] } };
    const links = flashcardLinks(withSnapshot({}), [withdrawn]);
    expect(links.has("cambridge/physics/9702/2025-2027/as/2.1.5")).toBe(false);
    expect(links.get("cambridge/physics/9702/2025-2027/as/2.1.3")).toEqual(["deck:a", "deck:b"]);
  });

  it("never lends one edition's cards to another", () => {
    expect(flashcardLinks({ ...laterEdition(), associations: withSnapshot({}).associations }, [outline]).size).toBe(0);
  });
});
