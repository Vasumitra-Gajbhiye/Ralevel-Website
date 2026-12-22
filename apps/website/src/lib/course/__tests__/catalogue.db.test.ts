// Public course reads against the local test Mongo (docker, port 27028).
// Opt-in:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 \
//     pnpm exec vitest run src/lib/course/__tests__/catalogue.db.test.ts
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { lessonKinds, publishedLessons, publishedLine, viewChapters } from "../view";
import { LEGACY_2_1_MARKDOWN, legacyRows } from "./fixtures";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: () => {} }));
vi.mock("@/lib/data-cache", () => ({
  cachedQuery: (_key: string[], fn: () => Promise<unknown>) => fn(),
}));

const CODES = ["9702", "9999"];
const ROUTE = { board: "cambridge", level: "as-level", subject: "physics", subjectCode: "9702" };
const DYNAMICS = legacyRows.find((r) => r.topicId === "3.1")!;
const DYNAMICS_PATH = `/learn/cambridge/as-level/physics/9702/${DYNAMICS.chapterSlug}/${DYNAMICS.slug}`;

describe.skipIf(!enabled)("public course reads (test database)", () => {
  let catalogue: typeof import("../catalogue");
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

  const pilot = (on: boolean) => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", on ? "local" : "");
  };
  const params = (value: Record<string, string | string[] | undefined>) => Promise.resolve(value);
  const course = async (read: ReturnType<typeof catalogue.readCourse>) => {
    const result = await read;
    if (result?.kind !== "course") throw new Error(`expected a course, got ${result?.kind ?? "null"}`);
    return result;
  };
  const lessonHrefs = (view: { stages: { chapters: { topics: { href: string | null }[] }[] }[] }) =>
    view.stages.flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => t.href)));

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    const connect = (await import("@/lib/mongodb")).default;
    await connect();
    db = mongoose.connection.db!;
    catalogue = await import("../catalogue");
  });

  const clear = () =>
    Promise.all([
      db.collection("topics").deleteMany({ code: { $in: CODES } }),
      db.collection("subjectguides").deleteMany({ examCode: { $in: CODES } }),
    ]);

  beforeEach(async () => {
    await clear();
    await db.collection("topics").insertMany([...legacyRows].reverse().map((row) => topicDoc(row)));
  });

  afterEach(() => vi.unstubAllEnvs());

  afterAll(async () => {
    if (!db) return;
    await clear();
    await mongoose.disconnect();
  });

  describe("pilot on", () => {
    beforeEach(() => pilot(true));

    it("reads the edition view, with section links only for headings in the body", async () => {
      const read = await course(catalogue.readCourse(ROUTE, params({})));
      expect(read.explicitEdition).toBe(false);
      expect(read.entry?.edition.years).toBe("2025-2027");
      expect(read.view.edition).toMatchObject({ pathway: "as", years: "2025–2027" });
      expect(read.view.lessons).toBe(32);
      const kinematics = read.view.stages[0].chapters[1].topics[0];
      expect(kinematics.sections.map((s) => s.href.split("#")[1])).toEqual([
        "quantities",
        "motion-graphs",
        "equations",
        "free-fall",
        "projectiles",
      ]);
    });

    it("keeps ?syllabus= on links when the edition was named", async () => {
      const read = await course(catalogue.readCourse(ROUTE, params({ syllabus: "2025-2027" })));
      expect(read.explicitEdition).toBe(true);
      expect(read.view.href).toBe("/learn/cambridge/as-level/physics/9702?syllabus=2025-2027");
      expect(lessonHrefs(read.view).filter(Boolean).every((h) => h!.includes("syllabus=2025-2027"))).toBe(true);
    });

    it.each([
      ["another edition", "2028-2030"],
      ["an empty value", ""],
      ["a repeated value", ["2025-2027", "2025-2027"]],
      ["a malformed value", "latest"],
    ])("reports an unknown edition for %s, never another edition", async (_name, syllabus) => {
      const read = await catalogue.readCourse(ROUTE, params({ syllabus }));
      expect(read).toEqual({
        kind: "unknown-edition",
        title: "Physics 9702",
        defaultHref: "/learn/cambridge/as-level/physics/9702",
      });
    });

    it("sends the additional level to the full course", async () => {
      expect(await catalogue.readCourse({ ...ROUTE, level: "a2-level" }, params({}))).toEqual({
        kind: "redirect",
        href: "/learn/cambridge/a-level/physics/9702#additional",
      });
      expect(await catalogue.readCourse({ ...ROUTE, level: "a2-level" }, params({ syllabus: "2025-2027" }))).toEqual({
        kind: "redirect",
        href: "/learn/cambridge/a-level/physics/9702?syllabus=2025-2027#additional",
      });
    });

    it("reads the full course at a-level, with AS first", async () => {
      const read = await course(catalogue.readCourse({ ...ROUTE, level: "a-level" }, params({})));
      expect(read.view.stages.map((s) => s.id)).toEqual(["as", "a2"]);
      expect(read.view).toMatchObject({ levelLabel: "A Level", topics: 76, lessons: 32 });
    });

    it("returns null for an unknown level or code", async () => {
      expect(await catalogue.readCourse({ ...ROUTE, level: "gcse" }, params({}))).toBeNull();
      expect(await catalogue.readCourse({ ...ROUTE, subjectCode: "1234" }, params({}))).toBeNull();
      expect(await catalogue.readCourse({ ...ROUTE, subject: "chemistry" }, params({}))).toBeNull();
    });

    it("shows an unpublished topic nowhere", async () => {
      await db.collection("topics").updateOne({ code: "9702", topicId: "3.1" }, { $set: { published: false } });
      const read = await course(catalogue.readCourse(ROUTE, params({})));
      const dynamics = read.view.stages[0].chapters[2].topics[0];
      expect(dynamics).toMatchObject({ id: "3.1", href: null, sections: [] });
      expect(read.view.lessons).toBe(31);

      const links = await catalogue.getCourseLinks();
      expect(links.topics.map((t) => t.ref)).not.toContain("3.1");
      expect(JSON.stringify(links)).not.toContain(DYNAMICS_PATH);
      const courses = await catalogue.getCourses();
      expect(courses.find((c) => c.code === "9702")?.lessons).toBe(31);
    });

    it("links the new lesson's sections from search, whatever the old body says", async () => {
      const links = await catalogue.getCourseLinks();
      expect(links.sections.filter((s) => s.kind === "section").map((s) => s.href.split("#")[1])).toEqual([
        "quantities",
        "motion-graphs",
        "equations",
        "free-fall",
        "projectiles",
      ]);

      const without = LEGACY_2_1_MARKDOWN.replace(/### Free Fall\n\n|### Experimental Determination of \$g\$\n\n/g, "");
      await db.collection("topics").updateOne({ code: "9702", topicId: "2.1" }, { $set: { detailedNotesMarkdown: without } });
      const trimmed = await catalogue.getCourseLinks();
      // The pilot page shows the new lesson, which still has this section.
      expect(trimmed.sections).toEqual(links.sections);
      // The lesson itself stays searchable.
      expect(trimmed.topics.map((t) => t.ref)).toContain("2.1");
    });

    it("finds practice only for a topic with questions", async () => {
      const { searchStudy } = await import("@/lib/study-catalogue");
      const links = await catalogue.getCourseLinks();
      const items = [...links.courses, ...links.topics, ...links.sections];
      const practice = "/practice?course=cambridge-physics-9702&topic=2.1";
      expect(items.filter((s) => s.kind === "practice").map((s) => s.href)).toEqual([practice]);
      for (const query of ["Physics questions", "9702 questions", "2.1 practice", "physics mcq"]) {
        expect(searchStudy(items, query)[0]?.href, query).toBe(practice);
      }
      // The lesson still comes first for its own number.
      expect(searchStudy(items, "9702 2.1")[0].kind).toBe("lesson");
    });

    // Phase 7.5.4, audit A06.
    it("marks only the lesson written for this edition as interactive, and counts the rest as older notes", async () => {
      const read = await course(catalogue.readCourse(ROUTE, params({})));
      const topics = viewChapters(read.view).flatMap((c) => c.topics);
      expect(topics.filter((t) => t.interactive).map((t) => t.id)).toEqual(["2.1"]);
      expect(lessonKinds(read.view)).toEqual({ interactive: 1, older: 31 });
      expect(publishedLine(read.view)).toBe("Of 32 syllabus topics: 1 interactive lesson, and older notes for 31 topics.");
      // The first action is the interactive lesson, never the first older notes.
      expect(publishedLessons(topics.filter((t) => t.interactive))[0].href).toBe(
        "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion",
      );
      expect(publishedLessons(topics)[0].id).toBe("1.1");
    });

    // Phase 7.5.5: the dashboard's "next lesson" and "N of M lessons read" are about the lessons
    // written for the course, not the 31 topics of older notes beside them.
    it("gives the dashboard only the interactive lesson to count and to offer next", async () => {
      const lessons = await catalogue.getCourseLessons();
      expect(lessons).toEqual([
        {
          course: "cambridge/physics/9702/2025-2027",
          topicId: "2.1",
          title: "2.1 Equations of motion",
          subject: expect.any(String),
          href: expect.stringContaining("/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion"),
        },
      ]);
    });

    it("gives the full course link only to the pilot course", async () => {
      await db.collection("topics").insertOne(
        topicDoc({ ...legacyRows[0], code: "9999", chapterSlug: "c", slug: "s", title: "t" }),
      );
      const courses = await catalogue.getCourses();
      expect(courses.find((c) => c.code === "9702")).toMatchObject({
        fullHref: "/learn/cambridge/a-level/physics/9702",
        years: "2025-2027",
      });
      expect(courses.find((c) => c.code === "9999")).toMatchObject({ fullHref: null, years: null });
    });
  });

  describe("pilot off", () => {
    beforeEach(() => pilot(false));

    it("lists published topics only, with no edition, and never reads searchParams", async () => {
      await db.collection("topics").updateOne({ code: "9702", topicId: "3.1" }, { $set: { published: false } });
      const trap = {
        then() {
          throw new Error("searchParams was read");
        },
      };
      const read = await course(catalogue.readCourse(ROUTE, trap as never));
      expect(read.entry).toBeNull();
      expect(read.explicitEdition).toBe(false);
      expect(read.view.edition).toBeNull();
      expect(read.view.lessons).toBe(31);
      const hrefs = lessonHrefs(read.view);
      expect(hrefs).not.toContain(DYNAMICS_PATH);
      expect(hrefs).toContain("/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion");
      expect(read.view.stages[0].chapters.map((c) => c.id).slice(-2)).toEqual(["10", "11"]);
    });

    it("has no a-level listing and no section links", async () => {
      expect(await catalogue.readCourse({ ...ROUTE, level: "a-level" }, params({}))).toBeNull();
      expect(await catalogue.readCourse({ ...ROUTE, level: "a2-level" }, params({}))).toBeNull();
      const links = await catalogue.getCourseLinks();
      expect(links.sections).toEqual([]);
      expect((await catalogue.getCourses())[0].fullHref).toBeNull();
    });

    // Phase 7.5.4: Home, Notes and the course page change only for a course with a verified syllabus.
    it("marks no lesson interactive, and gives Home and Notes no course to put first", async () => {
      const read = await course(catalogue.readCourse(ROUTE, params({})));
      expect(viewChapters(read.view).flatMap((c) => c.topics).some((t) => t.interactive)).toBe(false);
      expect(lessonKinds(read.view).interactive).toBe(0);
      expect(publishedLine(read.view)).toBe("32 lessons published.");
      expect((await catalogue.getCourses()).filter((c) => c.years)).toEqual([]);
    });

    it("gives the dashboard no course lessons at all", async () => {
      expect(await catalogue.getCourseLessons()).toEqual([]);
    });

    it("ignores a syllabus parameter", async () => {
      const read = await course(catalogue.readCourse(ROUTE, params({ syllabus: "2028-2030" })));
      expect(read.view.edition).toBeNull();
    });
  });

  describe("getChapterGuide", () => {
    const physics = { board: "cambridge", subject: "physics", code: "9702" };
    const guide = (chapter: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
      subjectName: "Physics",
      examCode: "9702",
      board: "cambridge",
      chapters: [chapter],
      ...extra,
    });

    it("picks the fullest of two duplicate documents", async () => {
      await db.collection("subjectguides").insertMany([
        guide({ slug: "kinematics", introduction: "Short." }),
        guide({
          slug: "kinematics",
          introduction: "Longer introduction.",
          keyConcepts: [{ title: "Speed", description: "Rate of change of distance.", _id: 1 }],
          examinerTips: ["Show units."],
        }),
        guide({ slug: "kinematics", introduction: "Wrong subject, and longest of all, to prove it is ignored." }, { subjectName: "Chemistry" }),
        guide({ slug: "kinematics", introduction: "Wrong board, and longest of all, to prove it is ignored too." }, { board: "aqa" }),
      ]);
      const result = await catalogue.getChapterGuide(physics, { id: "2", slug: "kinematics" });
      expect(result).toMatchObject({
        introduction: "Longer introduction.",
        keyConcepts: [{ title: "Speed", description: "Rate of change of distance." }],
        examinerTips: ["Show units."],
      });
      expect(result?.keyConcepts[0]).not.toHaveProperty("_id");
    });

    it("looks up chapter 10 by its guide slug, dc-circuits, not the route slug", async () => {
      await db.collection("subjectguides").insertMany([
        guide({ slug: "dc-circuits", introduction: "Guide for chapter 10." }),
        guide({ slug: "d-c-circuits", introduction: "Route slug, not used by the guide." }),
      ]);
      expect(await catalogue.getChapterGuide(physics, { id: "10", slug: "d-c-circuits" })).toMatchObject({
        introduction: "Guide for chapter 10.",
      });
    });

    it("returns null when no guide matches", async () => {
      expect(await catalogue.getChapterGuide(physics, { id: "2", slug: "kinematics" })).toBeNull();
    });
  });
});
