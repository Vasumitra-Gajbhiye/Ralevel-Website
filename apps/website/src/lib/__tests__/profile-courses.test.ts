import { describe, expect, it } from "vitest";
import type { UserProfile } from "../data/user-profile";
import { examYear, profileCourses } from "../profile-courses";

const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  name: "",
  email: "",
  redditUsername: "",
  discordUsername: "",
  boards: [],
  subjectsAS: [],
  subjectsA2: [],
  examSession: [],
  receiveEmails: false,
  nationalities: [],
  studyDestinations: [],
  intendedFields: [],
  ...over,
});

describe("profileCourses", () => {
  it("maps profile boards to route boards", () => {
    const courses = profileCourses(
      profile({
        subjectsAS: ["CAIE::9702::Physics", "Edexcel::9PH0::Physics"],
        subjectsA2: ["Edexcel_IAL::WPH11::Physics"],
      }),
    );
    expect(courses.map((c) => [c.board, c.code, c.level])).toEqual([
      ["cambridge", "9702", "AS"],
      ["edexcel-uk", "9PH0", "AS"],
      ["edexcel-ial", "WPH11", "A Level"],
    ]);
  });

  it("keeps the subject in both lists as A Level, once", () => {
    const [only, ...rest] = profileCourses(profile({ subjectsAS: ["CAIE::9702::Physics"], subjectsA2: ["CAIE::9702::Physics"] }));
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ board: "cambridge", code: "9702", name: "Physics", level: "A Level" });
  });
});

describe("examYear", () => {
  const now = new Date(2026, 11, 21);
  const sessions = [
    "CAIE::May/June 2028",
    "CAIE::Oct/Nov 2027",
    "CAIE::May/June 2027",
    "Edexcel::Jan 2027",
  ];
  const p = profile({ boards: ["CAIE", "Edexcel"], examSession: sessions });

  it("takes the earliest upcoming sitting for that board", () => {
    expect(examYear(p, "cambridge", now)).toBe(2027);
    expect(examYear(p, "edexcel-uk", now)).toBe(2027);
    expect(examYear(profile({ boards: ["CAIE"], examSession: ["CAIE::May/June 2028", "CAIE::Oct/Nov 2029"] }), "cambridge", now)).toBe(2028);
  });

  it("is null without a sitting for the board", () => {
    expect(examYear(p, "edexcel-ial", now)).toBeNull();
    expect(examYear(p, "aqa", now)).toBeNull();
    expect(examYear(profile({ boards: ["CAIE"] }), "cambridge", now)).toBeNull();
  });

  it("is null for a sitting that has passed", () => {
    expect(examYear(profile({ boards: ["CAIE"], examSession: ["CAIE::Oct/Nov 2026"] }), "cambridge", now)).toBeNull();
    // Still upcoming earlier in the same month the sitting ends.
    expect(examYear(profile({ boards: ["CAIE"], examSession: ["CAIE::Oct/Nov 2026"] }), "cambridge", new Date(2026, 9, 1))).toBe(2026);
  });
});
