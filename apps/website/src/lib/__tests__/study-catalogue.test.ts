import { describe, it, expect } from "vitest";
import {
  searchIndex,
  searchStudy,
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
const items = searchIndex({
  subjects,
  topics: [
    {
      title: "Momentum",
      detail: "Physics · Cambridge",
      href: "/learn/momentum",
    },
  ],
  decks: [],
});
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
});
