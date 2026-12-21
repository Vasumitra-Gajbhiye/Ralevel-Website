import { describe, expect, it } from "vitest";
import { entryForUrl } from "../registry";
import { chapterUrl, courseUrl, lessonUrl, parseLessonUrl, topicForParsedUrl } from "../urls";
import { entry, laterEdition, retitled } from "./fixtures";

const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";
const PHYSICS = { board: "cambridge", subject: "physics", code: "9702" } as const;

describe("lesson URLs", () => {
  it("keeps the existing default-edition paths", () => {
    expect(lessonUrl(entry, "2.1")).toBe(LESSON);
    expect(courseUrl(entry)).toBe("/learn/cambridge/as-level/physics/9702");
    expect(chapterUrl(entry, "2")).toBe("/learn/cambridge/as-level/physics/9702/kinematics");
    expect(chapterUrl(entry, "10")).toBe("/learn/cambridge/as-level/physics/9702/d-c-circuits");
  });

  it("carries view and section", () => {
    expect(lessonUrl(entry, "2.1", { view: "quick", section: "motion-graphs" })).toBe(
      `${LESSON}?view=quick#motion-graphs`,
    );
    expect(lessonUrl(entry, "2.1", { section: "free-fall" })).toBe(`${LESSON}#free-fall`);
  });

  it("keeps an explicit edition and always marks a non-default one", () => {
    expect(lessonUrl(entry, "2.1", { explicitEdition: true })).toBe(`${LESSON}?syllabus=2025-2027`);
    expect(lessonUrl(laterEdition(), "2.1", { view: "quick" })).toBe(`${LESSON}?syllabus=2028-2030&view=quick`);
  });

  it("keeps the course URL when additional-stage routes arrive", () => {
    const withA2 = {
      ...entry,
      associations: {
        ...entry.associations,
        routes: [
          { topicId: "12.1", level: "a-level", chapterSlug: "motion-in-a-circle", slug: "kinematics", review: { status: "unverified" as const } },
          ...entry.associations.routes,
        ],
      },
    };
    expect(courseUrl(withA2)).toBe(courseUrl(entry));
  });

  it("invents nothing for a missing route or section", () => {
    expect(lessonUrl(entry, "12.1")).toBeNull();
    expect(lessonUrl(entry, "99.1")).toBeNull();
    expect(lessonUrl(entry, "2.1", { section: "not-a-section" })).toBeNull();
    expect(lessonUrl(entry, "1.1", { section: "motion-graphs" })).toBeNull();
    expect(chapterUrl(entry, "12")).toBeNull();
  });

  it("does not change when titles change", () => {
    const renamed = retitled();
    expect(lessonUrl(renamed, "2.1", { view: "quick", section: "motion-graphs" })).toBe(
      lessonUrl(entry, "2.1", { view: "quick", section: "motion-graphs" }),
    );
    expect(courseUrl(renamed)).toBe(courseUrl(entry));
  });
});

describe("parsing", () => {
  it("round-trips a lesson URL to its topic", () => {
    const parsed = parseLessonUrl(`${LESSON}?syllabus=2025-2027&view=quick#motion-graphs`);
    expect(parsed).toMatchObject({ syllabus: "2025-2027", view: "quick", section: "motion-graphs" });
    expect(topicForParsedUrl(entry, parsed as never)).toBe("2.1");
  });

  it("rejects other sites and non-lesson paths", () => {
    expect(parseLessonUrl(`https://example.com${LESSON}`)).toBeNull();
    expect(parseLessonUrl(`//example.com${LESSON}`)).toBeNull();
    expect(parseLessonUrl("/learn/cambridge/as-level/physics/9702")).toBeNull();
    expect(parseLessonUrl("/dashboard")).toBeNull();
    expect(parseLessonUrl(`${LESSON}/../../../admin`)).toBeNull();
  });

  it("reports a malformed edition instead of guessing", () => {
    expect(parseLessonUrl(`${LESSON}?syllabus=latest`)).toEqual({ error: "syllabus" });
  });

  it("drops unsafe fragments", () => {
    expect(parseLessonUrl(`${LESSON}#<script>`)).toMatchObject({ section: null });
  });

  it("resolves the edition a URL names, never a nearby one", () => {
    expect(entryForUrl(PHYSICS, null)?.edition.years).toBe("2025-2027");
    expect(entryForUrl(PHYSICS, "2025-2027")?.edition.years).toBe("2025-2027");
    expect(entryForUrl(PHYSICS, "2028-2030")).toBeNull();
    expect(entryForUrl(PHYSICS, "")).toBeNull();
    expect(entryForUrl({ ...PHYSICS, code: "9701" }, null)).toBeNull();
  });
});
