// Phase 7.5.4, audit A06, A11, A16 and A19: what a student is offered first,
// what the lists say about each lesson, and the reader's toolbar on a phone.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import SubjectGrid from "@/components/study/SubjectGrid";
import type { CourseSummary, ViewStage } from "@/lib/course/view";
import type { StudySubject } from "@/lib/study-catalogue";
import CourseOutline, { KIND } from "../CourseOutline";
import LessonFooter from "../LessonFooter";
import StartCard from "../StartCard";
import LessonBar from "../lesson/LessonBar";
import LessonLinks from "../lesson/LessonLinks";

const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

describe("the course's first action", () => {
  const lessons = [{ id: "2.1", title: "Equations of motion", href: LESSON }];

  it("names the level, the exam years and how much is interactive, with one button", () => {
    const html = renderToStaticMarkup(
      createElement(StartCard, { courseId: "cambridge/physics/9702", lessons, scope: ["AS Level", "Exams in 2025–2027", "1 interactive topic"] }),
    );
    expect(text(html)).toContain("AS Level · Exams in 2025–2027 · 1 interactive topic");
    expect(text(html)).toContain("2.1 Equations of motion");
    expect(hrefs(html)).toEqual([LESSON]);
    expect(text(html)).toContain("Start lesson");
    // One flat pale cyan strip, not the gradient of the plain card.
    expect(html).toContain("bg-cyan-50");
    expect(html).not.toContain("bg-gradient");
  });

  it("is unchanged for a course without written lessons", () => {
    const html = renderToStaticMarkup(createElement(StartCard, { courseId: "x", lessons }));
    expect(text(html)).toContain("Start here");
    expect(text(html)).toContain("Open lesson");
    expect(html).toContain("bg-gradient-to-br");
    expect(text(html)).not.toContain("interactive");
  });

  it("shows nothing when there is no lesson to open", () => {
    expect(renderToStaticMarkup(createElement(StartCard, { courseId: "x", lessons: [], scope: ["AS Level"] }))).toBe("");
  });
});

describe("the syllabus list", () => {
  const stage = (interactive: boolean): ViewStage => ({
    id: "as",
    label: "AS Level",
    chapters: [
      { id: "1", title: "Physical quantities and units", slug: "a", href: "/a", topics: [{ id: "1.1", title: "Physical quantities", href: "/a/1", sections: [] }] },
      { id: "2", title: "Kinematics", slug: "b", href: "/b", topics: [{ id: "2.1", title: "Equations of motion", href: LESSON, sections: [], ...(interactive ? { interactive: true } : {}) }] },
    ],
  });

  it("says in words which lesson is interactive and which is older notes", () => {
    const html = text(renderToStaticMarkup(createElement(CourseOutline, { courseId: "c", stages: [stage(true)] })));
    expect(html).toMatch(new RegExp(`1\\.1 Physical quantities\\s+${KIND.older}`));
    expect(html).toMatch(new RegExp(`2\\.1 Equations of motion\\s+${KIND.interactive}`));
    // The official order is kept: 1.1 is still listed before 2.1.
    expect(html.indexOf("1.1")).toBeLessThan(html.indexOf("2.1"));
  });

  it("adds no label to a course where every lesson is the same kind", () => {
    const html = text(renderToStaticMarkup(createElement(CourseOutline, { courseId: "c", stages: [stage(false)] })));
    expect(html).not.toContain(KIND.older);
    expect(html).not.toContain(KIND.interactive);
  });
});

describe("the reader's toolbar", () => {
  const rail = {
    courseId: "cambridge/physics/9702",
    savedIn: "cambridge/physics/9702/2025-2027",
    topicId: "2.1",
    chapter: "2 Kinematics",
    courseTitle: "Physics 9702",
    courseHref: "/learn/cambridge/as-level/physics/9702",
    lessons: [{ id: "2.1", title: "Equations of motion", href: LESSON }],
    sections: [{ id: "equations", title: "Equations for uniform acceleration", pages: [{ id: "which-equation", title: "Choosing an equation", href: `${LESSON}/which-equation` }] }],
  };
  const html = renderToStaticMarkup(createElement(LessonBar, { rail }));

  it("is one control, for small screens only: the list of pages and how many are done", () => {
    const controls = [...html.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => text(m[2]).trim());
    expect(controls).toHaveLength(1);
    expect(controls[0]).toMatch(/^Pages/);
    expect(html).toContain("lg:hidden");
  });

  it("never cuts the Pages button short, and gives it a target at least 44px high", () => {
    const button = /<button\b[^>]*>[\s\S]*?<\/button>/.exec(html)![0];
    expect(button).not.toContain("truncate");
    expect(button).toContain("shrink-0");
    expect(button).toContain("min-h-11");
    expect(text(button)).not.toContain("Equations for uniform acceleration");
  });
});

describe("the other pages for a topic", () => {
  const draw = (practice?: string) => renderToStaticMarkup(createElement(LessonLinks, { links: [{ label: "Quick revision", href: `${LESSON}?view=quick` }, { label: "Practice", href: practice }] }));

  it("are links to their own pages, each with the arrow that says so", () => {
    const html = draw("/practice");
    expect(hrefs(html)).toEqual([`${LESSON}?view=quick`, "/practice"]);
    expect(html.match(/<svg/g)).toHaveLength(2);
    for (const [, classes] of html.matchAll(/<a\b[^>]*class="([^"]*)"/g)) expect(classes).toContain("min-h-11");
  });

  it("leaves practice out when the lesson has no questions", () => {
    expect(text(draw())).not.toContain("Practice");
  });
});

describe("a subject with a course on Home", () => {
  const subjects: StudySubject[] = [
    { slug: "physics", subject: "Physics", notes: 2, codes: ["9702"], boards: ["CAIE"], papers: [] },
    { slug: "history", subject: "History", notes: 1, codes: [], boards: [], papers: [] },
  ];
  const course: CourseSummary = {
    id: "cambridge/physics/9702",
    board: "cambridge",
    level: "as-level",
    subject: "physics",
    code: "9702",
    title: "Physics 9702",
    boardLabel: "Cambridge",
    levelLabel: "AS Level",
    lessons: 2,
    href: "/learn/cambridge/as-level/physics/9702",
    fullHref: "/learn/cambridge/a-level/physics/9702",
    years: "2025-2027",
  };

  it("opens the course, offers both levels once, and keeps the library one labelled link away", () => {
    const html = renderToStaticMarkup(createElement(SubjectGrid, { subjects, courses: [course], home: true }));
    const physics = html.split("</li>")[0];
    expect(text(physics)).toContain("Cambridge · 9702 · Exams in 2025–2027");
    expect(hrefs(physics)).toEqual([course.href, course.fullHref, "/resources/physics"]);
    expect(text(physics)).toContain("Community resources for Physics");
    // Each level is offered exactly once.
    expect(text(physics).match(/AS Level/g)).toHaveLength(1);
    expect(text(physics).match(/Full A Level/g)).toHaveLength(1);
    // Never a shortcut straight into one lesson.
    expect(html).not.toContain("equations-of-motion");
  });

  it("leaves every other subject, and a site with no such course, exactly as it was", () => {
    const withCourse = renderToStaticMarkup(createElement(SubjectGrid, { subjects, courses: [course], home: true }));
    const without = renderToStaticMarkup(createElement(SubjectGrid, { subjects, home: true }));
    const history = (html: string) => html.split("</li>").find((li) => li.includes("History"))!;
    expect(history(withCourse)).toBe(history(without));
    expect(hrefs(without)).toEqual(["/resources/physics", "/resources/history"]);
    // The list itself is laid out exactly as before.
    expect(/<ul class="([^"]*)"/.exec(without)![1]).toBe("grid gap-3 sm:grid-cols-2 lg:grid-cols-3");
    expect(text(without)).not.toContain("Community resources");
  });

  it("can list the library as plain rows, second to the course", () => {
    const html = renderToStaticMarkup(createElement(SubjectGrid, { subjects, section: "#notes", list: true }));
    expect(html).not.toContain("rounded-2xl border");
    expect(hrefs(html)).toEqual(["/resources/physics#notes", "/resources/history#notes"]);
  });
});

describe("flashcards from a lesson", () => {
  const props = { courseId: "c", topicId: "2.1", subject: "physics", flashcards: true };

  // Student-experience audit VIS-02: at the end of 2.1 the whole Physics library, a Waves
  // deck, stood beside "Practise this topic". It stays on the course page and in the library.
  it("is only on older notes: a lesson written for the course doesn't ask for it", () => {
    const html = renderToStaticMarkup(createElement(LessonFooter, props));
    expect(hrefs(html)).toContain("/flashcards/physics");
    const page = readFileSync(join(process.cwd(), "src/components/course/lesson/LessonPageView.tsx"), "utf8");
    expect(page).not.toMatch(/LessonFooter|flashcards/);
  });

  it("offers no flashcards at all when the subject has no deck", () => {
    const html = renderToStaticMarkup(createElement(LessonFooter, { ...props, flashcards: false }));
    expect(html).not.toContain("/flashcards/");
  });
});
