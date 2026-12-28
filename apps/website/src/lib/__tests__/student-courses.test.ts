import { describe, expect, it } from "vitest";
import type { CourseSummary } from "../course/view";
import type { UserProfile } from "../data/user-profile";
import { studentCourses } from "../student-courses";
import type { StudySubject } from "../study-catalogue";

const profile = (over: Partial<UserProfile>): UserProfile => ({
  name: "Aisha",
  email: "aisha@example.com",
  redditUsername: "aisha",
  discordUsername: "aisha",
  boards: [],
  subjectsAS: [],
  subjectsA2: [],
  examSession: [],
  receiveEmails: true,
  nationalities: ["GB"],
  studyDestinations: ["US"],
  intendedFields: [],
  ...over,
});
const subject = (slug: string, name: string, notes: number, codes: string[] = []): StudySubject => ({ slug, subject: name, notes, codes, boards: [], papers: [] });
const subjects = [subject("physics", "Physics", 4, ["9702"]), subject("biology", "Biology", 0), subject("law", "Law", 2)];
const physics = {
  id: "cambridge/physics/9702",
  board: "cambridge",
  level: "as-level",
  subject: "physics",
  code: "9702",
  title: "Physics 9702",
  boardLabel: "CAIE",
  levelLabel: "AS Level",
  lessons: 3,
  href: "/learn/cambridge/as-level/physics/9702",
  fullHref: null,
  years: null,
} as CourseSummary;

describe("studentCourses", () => {
  it("names the student's course, their other subjects and the order of the resources", () => {
    const own = studentCourses(profile({ subjectsAS: ["CAIE::9702::Physics"], subjectsA2: ["CAIE::9700::Biology"] }), subjects, [physics]);
    expect(own.courses).toEqual([{ course: physics.href, href: physics.href, levelLabel: "AS Level", otherYear: null }]);
    // A subject without notes still has a library here.
    expect(own.library).toEqual([{ slug: "biology", subject: "Biology", notes: 0 }]);
    expect(own.subjects).toEqual(["biology", "physics"]);
  });

  it("sends nothing else from the profile", () => {
    const own = studentCourses(profile({ subjectsAS: ["CAIE::9702::Physics"] }), subjects, [physics]);
    expect(Object.keys(own).sort()).toEqual(["courses", "library", "subjects"]);
    expect(JSON.stringify(own)).not.toMatch(/aisha|GB|US/i);
  });

  it("is empty for a profile with no subjects", () => {
    expect(studentCourses(profile({}), subjects, [physics])).toEqual({ courses: [], library: [], subjects: [] });
  });
});
