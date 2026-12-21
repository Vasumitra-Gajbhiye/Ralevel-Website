// Course server reads against the local test Mongo (docker, port 27028).
// Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course --no-file-parallelism
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LEGACY_2_1_MARKDOWN, legacyRows } from "./fixtures";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({
  cachedQuery: (_key: string[], fn: () => Promise<unknown>) => fn(),
}));

const KEY = "cambridge/physics/9702/2025-2027" as const;
const CODES = ["9702", "9999"];

describe.skipIf(!enabled)("course server reads (test database)", () => {
  let server: typeof import("../server");
  let curriculum: typeof import("@/lib/data/curriculum");
  let db: mongoose.mongo.Db;

  const topicDoc = (row: (typeof legacyRows)[number], extra: Record<string, unknown> = {}) => ({
    ...row,
    chapter: row.topicId.split(".")[0],
    chapterTitle: row.chapterSlug,
    introMarkdown: "",
    detailedNotesMarkdown: row.topicId === "2.1" ? LEGACY_2_1_MARKDOWN : `## ${row.title}`,
    quickRevisionMarkdown: "",
    published: true,
    ...extra,
  });

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    const connect = (await import("@/lib/mongodb")).default;
    await connect();
    db = mongoose.connection.db!;
    server = await import("../server");
    curriculum = await import("@/lib/data/curriculum");
  });

  const clear = () =>
    Promise.all([
      db.collection("topics").deleteMany({ code: { $in: CODES } }),
      db.collection("mcqs").deleteMany({ code: { $in: CODES } }),
      db.collection("subjectguides").deleteMany({ examCode: { $in: CODES } }),
      db.collection("flashcardoutlines").deleteMany({ code: { $in: CODES } }),
    ]);

  beforeEach(async () => {
    await clear();
    // Reverse insertion order so nothing relies on natural order.
    await db.collection("topics").insertMany([...legacyRows].reverse().map((row) => topicDoc(row)));
  });

  afterAll(async () => {
    if (!db) return;
    await clear();
    await mongoose.disconnect();
  });

  it("lists legacy course topics in syllabus order", async () => {
    const base = { ...legacyRows[0], code: "9999", chapterSlug: "c", title: "t" };
    await db.collection("topics").insertMany(
      ["2.10", "10.1", "2.9", "2.1"].map((topicId) => topicDoc({ ...base, topicId, slug: `s${topicId}` })),
    );
    const topics = await curriculum.getSubjectTopics("cambridge", "as-level", "physics", "9999");
    expect(topics.map((t) => t.topicId)).toEqual(["2.1", "2.9", "2.10", "10.1"]);
    const page = await curriculum.getTopicPageData("cambridge", "as-level", "physics", "9999", "c", "s2.9");
    expect(page.chapterTopics.map((t) => t.topicId)).toEqual(["2.1", "2.9", "2.10", "10.1"]);
  });

  it("builds the course tree from published records only", async () => {
    await db.collection("topics").updateOne({ code: "9702", topicId: "3.1" }, { $set: { published: false } });
    const tree = await server.getCourseTree(KEY, "full");
    expect(tree.counts).toMatchObject({ chapters: 25, topics: 76, lessons: 31 });
    const dynamics = tree.stages[0].chapters[2].topics[0];
    expect(dynamics).toMatchObject({ id: "3.1", lesson: "missing", url: null });
    expect(tree.stages[0].chapters.map((c) => c.id).slice(-2)).toEqual(["10", "11"]);
  });

  it("reads one lesson with its stable sections", async () => {
    const read = await server.getLesson(KEY, "2.1");
    expect(read?.body?.detailedNotesMarkdown).toContain("Graphical Representation");
    expect(read?.lesson.sections.map((s) => s.id)).toEqual([
      "quantities",
      "motion-graphs",
      "equations",
      "free-fall",
      "projectiles",
    ]);
    expect(read?.lesson.unmappedHeadings).toEqual([]);
    expect(await server.getLesson(KEY, "99.1")).toBeNull();
  });

  it("keeps an unpublished lesson out of public reads", async () => {
    await db.collection("topics").updateOne({ code: "9702", topicId: "2.1" }, { $set: { published: false } });
    const read = await server.getLesson(KEY, "2.1");
    expect(read?.body).toBeNull();
    expect(read?.lesson.url).toBeNull();
  });

  it("links no cards or questions without reviewed associations", async () => {
    const question = {
      board: "cambridge", level: "as-level", subject: "physics", code: "9702",
      chapterSlug: "kinematics", topicSlug: "equations-of-motion", topicId: "2.1",
      type: "calculation", difficulty: "easy", stem: "s", options: ["a", "b", "c", "d"],
      answer: 0, explain: "e", published: true,
    };
    await db.collection("mcqs").insertMany([question, { ...question, published: false }]);
    const assets = await server.getLinkedAssets(KEY, "2.1");
    expect(assets).toEqual({ flashcards: {}, verifiedQuestions: 0 });
    expect(await server.getLinkedAssets(KEY, "99.1")).toBeNull();
    const report = await server.getCourseReport(KEY);
    expect(report.issues).toContainEqual({
      kind: "questions-unmapped",
      ref: "2.1",
      detail: "1 published questions have no reviewed point mapping.",
    });
    const availability = await server.getAvailability(KEY);
    expect(availability).toMatchObject({
      lessons: 32,
      topics: 76,
      plannedSections: 5,
      transcribedPoints: 9,
      verifiedQuestions: 0,
      flashcardPoints: 0,
    });
  });

  it("reports guide, outline and question gaps for staff", async () => {
    await db.collection("subjectguides").insertMany([
      { subjectName: "Physics", examCode: "9702", board: "cambridge", chapters: [{ slug: "dc-circuits", title: "10" }] },
      { subjectName: "Physics", examCode: "9702", board: "cambridge", chapters: [{ slug: "kinematics", title: "2" }] },
    ]);
    await db.collection("flashcardoutlines").insertOne({
      subject: "physics", board: "CAIE", level: "AS", code: "9702", years: "2025-2027",
      sourceUrl: "https://example.com", topics: [], status: "approved", revision: 2, runId: "r",
    });
    const report = await server.getCourseReport(KEY);
    const kinds = new Set(report.issues.map((i) => i.kind));
    for (const kind of ["guide-duplicate", "guide-slug-mismatch", "outline-not-snapshotted", "review-pending"]) {
      expect(kinds.has(kind as never), kind).toBe(true);
    }
    expect(report.issues.find((i) => i.kind === "outline-not-snapshotted")?.ref).toBe("CAIE AS 2025-2027 r2");
    expect(report.lessons[0].sections).toHaveLength(5);
    expect(JSON.stringify(report)).not.toContain("Distance is a scalar");
  });
});
