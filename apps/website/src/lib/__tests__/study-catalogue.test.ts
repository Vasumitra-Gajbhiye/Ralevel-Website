import { describe, it, expect } from "vitest";
import {
  searchIndex,
  searchStudy,
  matchesStudyQuery,
  normalizeStudyQuery,
  type StudyLink,
  filterSubjects,
  type StudySubject,
} from "../study-catalogue";

const subjects: StudySubject[] = [
  {
    subject: "Physics",
    slug: "physics",
    notes: 3,
    codes: ["9702"],
    boards: ["CAIE"],
    papers: [
      { board: "Edexcel", year: "2022" },
      { board: "CAIE", year: "2025" },
    ],
  },
  {
    subject: "Further Mathematics",
    slug: "further-mathematics",
    notes: 0,
    codes: [],
    boards: [],
    papers: [],
  },
  {
    subject: "Mathematics",
    slug: "mathematics",
    notes: 0,
    codes: [],
    boards: [],
    papers: [],
  },
];
const where = "Physics 9702 · Cambridge · AS Level";
const lesson = (ref: string, title: string, slug: string): StudyLink => ({
  kind: "lesson",
  ref,
  title,
  detail: `Lesson ${ref} · ${where}`,
  href: `/learn/cambridge/as-level/physics/9702/x/${slug}`,
  keywords: "notes",
});
const section = (
  title: string,
  keywords: string,
  parent = "2.1 Equations of motion",
  slug = "equations-of-motion",
): StudyLink => ({
  kind: "section",
  title,
  detail: `In ${parent} · ${where}`,
  href: `/learn/cambridge/as-level/physics/9702/x/${slug}#${title.toLowerCase().replace(/ /g, "-")}`,
  keywords,
});
const items = searchIndex({
  subjects,
  courses: [
    {
      kind: "course",
      ref: "9702",
      subject: "physics",
      title: "Physics 9702",
      detail: "Course · Cambridge · AS Level",
      href: "/learn/cambridge/as-level/physics/9702",
      keywords: "physics 9702 cambridge as level notes lessons revision",
    },
  ],
  topics: [
    {
      title: "Momentum",
      detail: "Physics · Cambridge",
      href: "/learn/momentum",
    },
    lesson("1.2", "Units and errors", "units"),
    lesson("2.1", "Equations of motion", "equations-of-motion"),
    lesson("2.10", "Decoy ten", "decoy-ten"),
    lesson("7.1", "Electric fields", "fields"),
    lesson("10.1", "Waves", "waves"),
    lesson("12.1", "Decoy twelve", "decoy-twelve"),
  ],
  sections: [
    section(
      "Motion graphs",
      "2.1.2 2.1.3 2.1.4 2.1.5 Find displacement from the area under a velocity–time graph",
    ),
    section("Projectiles", "2.1.7 projectile motion"),
    section("Decoy graphs", "12.1.3 velocity time graph", "12.1 Decoy twelve", "decoy-twelve"),
  ],
  decks: [],
});
const first = (q: string) => searchStudy(items, q)[0]?.title;
describe("study catalogue", () => {
  it("prioritises exact subjects and handles aliases, codes and board names", () => {
    expect(searchStudy(items, " maths ")[0].href).toBe(
      "/resources/mathematics",
    );
    expect(searchStudy(items, "9702 papers")[0].href).toBe(
      "/resources/physics#papers",
    );
    expect(searchStudy(items, "cie momentum")[0].href).toBe("/learn/momentum");
  });
  it("hides unavailable sections and handles empty searches", () => {
    expect(searchStudy(items, "maths notes")).toEqual([]);
    expect(searchStudy(items, " ")).toEqual([]);
  });
  it("matches board and year on the same paper", () => {
    expect(filterSubjects(subjects, "", "Edexcel", "2025")).toEqual([]);
    expect(filterSubjects(subjects, "9702", "CAIE", "2025")).toEqual([
      { ...subjects[0], papers: [subjects[0].papers[1]] },
    ]);
  });
  it("finds lessons by reference and name", () => {
    for (const q of ["9702 2.1", "2.1", "2.1.", "equations of motion"])
      expect(first(q)).toBe("Equations of motion");
  });
  it("matches decimal references only whole or as parents", () => {
    expect(matchesStudyQuery("Lesson 12.1", "2.1")).toBe(false);
    expect(matchesStudyQuery("Lesson 2.10", "2.1")).toBe(false);
    expect(matchesStudyQuery("Papers 2025", "2.1")).toBe(false);
    expect(matchesStudyQuery("Section 2.1.3", "2.1")).toBe(true);
    const titles = searchStudy(items, "2.1").map((i) => i.title);
    expect(titles).not.toContain("Decoy twelve");
    expect(titles).not.toContain("Decoy ten");
    expect(titles).not.toContain("Physics past papers");
    expect(normalizeStudyQuery("2.1.")).toBe("2.1");
    expect(normalizeStudyQuery("velocity–time")).toBe("velocity time");
  });
  it("finds sections by words, plurals and reference", () => {
    for (const q of [
      "9702 velocity time graph",
      "velocity-time graph",
      "velocity time graphs",
      "9702 2.1.3",
    ])
      expect(first(q)).toBe("Motion graphs");
    expect(first("12.1.3")).toBe("Decoy graphs");
  });
  it("ranks the course and past papers", () => {
    expect(first("9702")).toBe("Physics 9702");
    expect(first("physics 9702")).toBe("Physics 9702");
    expect(first("9702 past papers")).toBe("Physics past papers");
    expect(first("9702 papers")).toBe("Physics past papers");
    const top = searchStudy(items, "physics").slice(0, 3).map((i) => i.href);
    expect(top).toContain("/resources/physics");
    expect(top).toContain("/learn/cambridge/as-level/physics/9702");
  });
  it("keeps plural tolerance narrow", () => {
    expect(matchesStudyQuery("graph", "graphs")).toBe(true);
    expect(matchesStudyQuery("graph", "stress")).toBe(false);
    expect(matchesStudyQuery("mathematics", "maths")).toBe(true);
    expect(searchStudy(items, "1.2")).toHaveLength(1);
  });
});
