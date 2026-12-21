import { describe, expect, it } from "vitest";
import { getSubjectBreadcrumbSegments } from "../SubjectBreadcrumb";

const course = { board: "cambridge", level: "as-level", subject: "physics", subjectCode: "9702" };

describe("getSubjectBreadcrumbSegments", () => {
  it("builds default links from the course path", () => {
    expect(
      getSubjectBreadcrumbSegments({ ...course, chapter: { slug: "kinematics", title: "Kinematics" }, currentPage: "Equations of motion" }),
    ).toEqual([
      { label: "Revision notes", href: "/notes" },
      { label: "Physics 9702", href: "/learn/cambridge/as-level/physics/9702" },
      { label: "Kinematics", href: "/learn/cambridge/as-level/physics/9702/kinematics" },
      { label: "Equations of motion" },
    ]);
  });

  it("prefers the given course and chapter links, such as ones carrying ?syllabus=", () => {
    const segments = getSubjectBreadcrumbSegments({
      ...course,
      subjectHref: "/learn/cambridge/as-level/physics/9702?syllabus=2025-2027",
      chapter: { slug: "kinematics", title: "Kinematics", href: "/learn/cambridge/as-level/physics/9702/kinematics?syllabus=2025-2027" },
      currentPage: "Equations of motion",
    });
    expect(segments.map((s) => s.href)).toEqual([
      "/notes",
      "/learn/cambridge/as-level/physics/9702?syllabus=2025-2027",
      "/learn/cambridge/as-level/physics/9702/kinematics?syllabus=2025-2027",
      undefined,
    ]);
  });

  it("uses the course link on a chapter page, and leaves the course page without a self-link", () => {
    expect(
      getSubjectBreadcrumbSegments({ ...course, subjectHref: "/custom", currentPage: "Kinematics" }).map((s) => s.href),
    ).toEqual(["/notes", "/custom", undefined]);
    expect(getSubjectBreadcrumbSegments({ ...course, subjectHref: "/custom", currentPage: "Physics 9702" })).toEqual([
      { label: "Revision notes", href: "/notes" },
      { label: "Physics 9702" },
    ]);
  });

  it("falls back to a label from the slug when the chapter has no title", () => {
    const segments = getSubjectBreadcrumbSegments({ ...course, chapter: { slug: "d-c-circuits" }, currentPage: "x" });
    expect(segments[2].label).toBeTruthy();
    expect(segments[2].href).toBe("/learn/cambridge/as-level/physics/9702/d-c-circuits");
  });
});
