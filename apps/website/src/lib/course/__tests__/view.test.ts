import { describe, expect, it } from "vitest";
import { buildCourseTree } from "../adapter";
import {
  chapterInView,
  editionView,
  lessonKinds,
  matchCourses,
  publishedLessons,
  publishedLine,
  publishedView,
  viewChapters,
  type CourseSummary,
  type StudentSubject,
} from "../view";
import { entry, legacyRows, retitled } from "./fixtures";

const asTree = buildCourseTree(entry, legacyRows, "as");
const fullTree = buildCourseTree(entry, legacyRows, "full");
const asView = editionView(entry, asTree);
const fullView = editionView(entry, fullTree);

const links = (view: ReturnType<typeof editionView>) =>
  viewChapters(view).flatMap((c) => [c.href, ...c.topics.flatMap((t) => [t.href, ...t.sections.map((s) => s.href)])]);

describe("editionView: AS", () => {
  it("lists 11 AS chapters with working lesson URLs", () => {
    expect(asView.stages.map((s) => s.id)).toEqual(["as"]);
    expect(viewChapters(asView)).toHaveLength(11);
    expect(asView).toMatchObject({ levelLabel: "AS Level", lessons: 32, topics: 32, href: "/learn/cambridge/as-level/physics/9702" });
    expect(asView.edition).toMatchObject({ years: "2025–2027", pathway: "as" });
    expect(asView.edition!.practicals.map((p) => p.paper)).toEqual(["Paper 3"]);
    const lesson = viewChapters(asView)[1].topics[0];
    expect(lesson).toMatchObject({
      id: "2.1",
      href: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion",
    });
  });

  it("starts at the first lesson, 1.1, and lists only published lessons", () => {
    const topics = viewChapters(asView).flatMap((c) => c.topics);
    expect(publishedLessons(topics)[0]).toMatchObject({ id: "1.1", href: topics[0].href });
    expect(publishedLessons(topics)).toHaveLength(32);
    expect(publishedLessons([{ ...topics[0], href: null }, topics[1]]).map((t) => t.id)).toEqual([topics[1].id]);
  });

  it("links anchored sections to the lesson with a fragment", () => {
    const view = editionView(entry, asTree, { "2.1": [{ id: "motion-graphs", title: "Motion graphs" }] });
    expect(viewChapters(view)[1].topics[0].sections).toEqual([
      {
        title: "Motion graphs",
        href: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion#motion-graphs",
      },
    ]);
  });

  it("finds a chapter's published neighbours", () => {
    const slug = viewChapters(asView)[1].slug!;
    const found = chapterInView(asView, slug)!;
    expect(found.chapter.id).toBe("2");
    expect(found.previous?.id).toBe("1");
    expect(found.next?.id).toBe("3");
    expect(chapterInView(asView, "no-such-chapter")).toBeNull();
    expect(chapterInView(asView, viewChapters(asView)[0].slug!)!.previous).toBeNull();
    expect(chapterInView(asView, viewChapters(asView)[10].slug!)!.next).toBeNull();
  });
});

describe("editionView: full A Level", () => {
  it("lists AS first and leaves the additional stage unlinked", () => {
    expect(fullView.stages.map((s) => s.id)).toEqual(["as", "a2"]);
    expect(fullView).toMatchObject({ levelLabel: "A Level", lessons: 32, topics: 76, href: "/learn/cambridge/a-level/physics/9702" });
    const additional = viewChapters({ ...fullView, stages: [fullView.stages[1]] });
    expect(additional.length).toBeGreaterThan(0);
    for (const chapter of additional) {
      expect(chapter.href).toBeNull();
      expect(chapter.topics.every((t) => t.href === null && t.sections.length === 0)).toBe(true);
    }
  });

  it("keeps lesson URLs under as-level and shows both practical papers", () => {
    const hrefs = links(fullView).filter((h): h is string => !!h);
    expect(hrefs.every((h) => h.startsWith("/learn/cambridge/as-level/"))).toBe(true);
    expect(fullView.edition!.practicals.map((p) => p.paper)).toEqual(["Paper 3", "Paper 5"]);
    expect(fullView.edition!.pathways.map((p) => p.href)).toEqual([
      "/learn/cambridge/as-level/physics/9702",
      "/learn/cambridge/a-level/physics/9702",
    ]);
  });

  it("describes the planned 2028–2030 edition without linking it", () => {
    expect(fullView.edition!.planned.map((p) => p.years)).toEqual(["2028–2030"]);
  });
});

describe("edition URLs", () => {
  it("keeps ?syllabus= on every link when the edition was explicit", () => {
    const view = editionView(entry, fullTree, { "2.1": [{ id: "motion-graphs", title: "Motion graphs" }] }, { explicitEdition: true });
    const hrefs = [view.href, ...view.edition!.pathways.map((p) => p.href), ...links(view)].filter((h): h is string => !!h);
    expect(hrefs.length).toBeGreaterThan(40);
    for (const href of hrefs) expect(href, href).toContain("syllabus=2025-2027");
    expect(links(view).some((h) => h?.includes("?syllabus=2025-2027#motion-graphs"))).toBe(true);
  });

  it("leaves the default edition implicit otherwise", () => {
    expect(links(fullView).filter((h) => h?.includes("syllabus"))).toEqual([]);
  });

  it("never changes a URL when titles change", () => {
    const renamed = retitled();
    const view = editionView(renamed, buildCourseTree(renamed, legacyRows, "full"));
    expect(view.stages[0].chapters[0].title).toMatch(/^Renamed /);
    expect(links(view)).toEqual(links(fullView));
    expect(view.href).toBe(fullView.href);
  });

  it("gives a null href, never a dead link, when no published row exists", () => {
    const rows = legacyRows.filter((r) => r.topicId !== "10.1");
    const view = editionView(entry, buildCourseTree(entry, rows, "as"), { "10.1": [{ id: "motion-graphs", title: "x" }] });
    const chapter = viewChapters(view)[9];
    expect(chapter.topics[0]).toMatchObject({ id: "10.1", href: null, sections: [] });
    expect(view.lessons).toBe(31);
    // Chapter 10 still has other lessons, so it stays linked.
    expect(chapter.href).not.toBeNull();
  });

  it("unlinks a chapter once none of its lessons are published", () => {
    const rows = legacyRows.filter((r) => !r.topicId.startsWith("2."));
    const view = editionView(entry, buildCourseTree(entry, rows, "as"));
    expect(viewChapters(view)[1].href).toBeNull();
    expect(chapterInView(view, viewChapters(view)[1].slug!)).toBeNull();
    expect(chapterInView(view, viewChapters(view)[0].slug!)!.next?.id).toBe("3");
  });
});

describe("publishedView", () => {
  const row = (topicId: string, chapterSlug: string, chapterTitle: string) => ({
    topicId,
    title: `Topic ${topicId}`,
    slug: `t-${topicId}`,
    chapterSlug,
    chapterTitle,
  });
  const course = { board: "aqa", level: "as-level", subject: "chemistry", code: "7405", href: "/learn/aqa/as-level/chemistry/7405" };

  it("orders 2.10 after 2.9 and chapter 10 after 9, with no edition", () => {
    const view = publishedView(course, [
      row("10.1", "ten", "Ten"),
      row("2.10", "two", "Two"),
      row("9.1", "nine", "Nine"),
      row("2.9", "two", "Two"),
    ]);
    expect(view.edition).toBeNull();
    expect(view.stages[0].chapters.map((c) => c.id)).toEqual(["2", "9", "10"]);
    expect(view.stages[0].chapters[0].topics.map((t) => t.id)).toEqual(["2.9", "2.10"]);
    expect(view.stages[0].chapters[0].topics[0].href).toBe("/learn/aqa/as-level/chemistry/7405/two/t-2.9");
    expect(view).toMatchObject({ lessons: 4, topics: 4, href: course.href });
  });
});

describe("matchCourses", () => {
  const summary = (over: Partial<CourseSummary> = {}): CourseSummary => ({
    id: "cambridge/physics/9702",
    board: "cambridge",
    level: "as-level",
    subject: "physics",
    code: "9702",
    title: "Physics 9702",
    boardLabel: "Cambridge",
    levelLabel: "AS Level",
    lessons: 32,
    href: "/learn/cambridge/as-level/physics/9702",
    fullHref: "/learn/cambridge/a-level/physics/9702",
    years: "2025-2027",
    ...over,
  });
  const physics: StudentSubject = { board: "cambridge", code: "9702", name: "Physics", level: "AS" };

  it("needs both board and code to match", () => {
    const other = summary({ id: "aqa/physics/9702", board: "aqa" });
    const { matched, unmatched } = matchCourses([other, summary()], [physics]);
    expect(matched.map((m) => m.course.board)).toEqual(["cambridge"]);
    expect(unmatched).toEqual([]);

    const onlyOther = matchCourses([other], [physics]);
    expect(onlyOther.matched).toEqual([]);
    expect(onlyOther.unmatched).toEqual([physics]);
    expect(matchCourses([summary()], [{ ...physics, code: "9701" }]).unmatched).toHaveLength(1);
    expect(matchCourses([summary()], [{ ...physics, board: null }]).unmatched).toHaveLength(1);
  });

  it("sends A Level students to the full course when there is one", () => {
    const aLevel = { ...physics, level: "A Level" as const };
    expect(matchCourses([summary()], [aLevel]).matched[0]).toMatchObject({
      href: "/learn/cambridge/a-level/physics/9702",
      levelLabel: "A Level",
    });
    expect(matchCourses([summary({ fullHref: null })], [aLevel]).matched[0]).toMatchObject({
      href: "/learn/cambridge/as-level/physics/9702",
      levelLabel: "AS Level",
    });
    expect(matchCourses([summary()], [physics]).matched[0].href).toBe("/learn/cambridge/as-level/physics/9702");
  });

  it("flags an exam year outside the edition only", () => {
    const at = (year: number | null) => matchCourses([summary()], [physics], () => year).matched[0].otherYear;
    expect(at(2026)).toBeNull();
    expect(at(2025)).toBeNull();
    expect(at(2027)).toBeNull();
    expect(at(2028)).toBe(2028);
    expect(at(2024)).toBe(2024);
    expect(at(null)).toBeNull();
    expect(matchCourses([summary({ years: null })], [physics], () => 2040).matched[0].otherYear).toBeNull();
  });

  it("picks the course for the student's own level when a board and code have two", () => {
    const as = summary();
    const full = summary({ level: "a-level", levelLabel: "A Level", href: "/learn/cambridge/a-level/physics/9702", fullHref: null });
    const aLevel = { ...physics, level: "A Level" as const };
    expect(matchCourses([as, full], [aLevel]).matched[0].course).toBe(full);
    expect(matchCourses([full, as], [physics]).matched[0].course).toBe(as);
    // With only one level published, the student still gets a course.
    expect(matchCourses([full], [physics]).matched[0].course).toBe(full);
  });

  it("asks for the year by the course's board", () => {
    const boards: string[] = [];
    matchCourses([summary()], [physics], (board) => (boards.push(board), null));
    expect(boards).toEqual(["cambridge"]);
  });

  it("keeps unmatched subjects and copes with no profile", () => {
    const history: StudentSubject = { board: "cambridge", code: "9489", name: "History", level: "AS" };
    const { matched, unmatched } = matchCourses([summary()], [history, physics]);
    expect(unmatched).toEqual([history]);
    expect(matched).toHaveLength(1);
    expect(matchCourses([summary()], [])).toEqual({ matched: [], unmatched: [] });
  });
});

// Phase 7.5.4, audit A06: a lesson written for the edition is told apart from
// older notes in data, so no page has to guess from a title or a section count.
describe("interactive lessons and older notes", () => {
  const view = editionView(entry, asTree, {}, { interactive: ["2.1"] });
  const topics = viewChapters(view).flatMap((c) => c.topics);

  it("marks only the topics it is told have a written lesson", () => {
    expect(topics.filter((t) => t.interactive).map((t) => t.id)).toEqual(["2.1"]);
    expect(topics.find((t) => t.id === "1.1")).not.toHaveProperty("interactive");
  });

  it("marks nothing unless told, so every other course reads as before", () => {
    expect(viewChapters(asView).flatMap((c) => c.topics).some((t) => t.interactive)).toBe(false);
    expect(viewChapters(publishedView({ board: "cambridge", level: "as-level", subject: "physics", code: "9702", href: "/x" }, [])).length).toBe(0);
  });

  it("never marks a topic that has no published lesson", () => {
    const none = buildCourseTree(entry, [], "as");
    const empty = editionView(entry, none, {}, { interactive: ["2.1"] });
    expect(viewChapters(empty).flatMap((c) => c.topics).some((t) => t.interactive)).toBe(false);
  });

  it("keeps the marker out of every address", () => {
    expect(links(view)).toEqual(links(asView));
    expect(view.href).toBe(asView.href);
    expect(JSON.stringify(view.edition)).not.toContain("interactive");
  });

  it("counts older notes separately, never as interactive lessons", () => {
    expect(lessonKinds(view)).toEqual({ interactive: 1, older: 31 });
    expect(lessonKinds(asView)).toEqual({ interactive: 0, older: 32 });
  });

  it("says what is published in words", () => {
    expect(publishedLine(view)).toBe("Of 32 syllabus topics: 1 interactive lesson, and older notes for 31 topics.");
    expect(publishedLine(editionView(entry, asTree, {}, { interactive: topics.map((t) => t.id) }))).toBe(
      "Of 32 syllabus topics: 32 interactive lessons.",
    );
    // Without a written lesson the sentence is the one the page always had.
    expect(publishedLine(asView)).toBe("32 lessons published.");
    expect(publishedLine({ ...asView, lessons: 2 })).toBe("Lessons published for 2 of 32 syllabus topics.");
  });

  it("starts at the interactive lesson, not at 1.1", () => {
    expect(publishedLessons(topics.filter((t) => t.interactive))[0]).toMatchObject({
      id: "2.1",
      href: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion",
    });
  });
});
