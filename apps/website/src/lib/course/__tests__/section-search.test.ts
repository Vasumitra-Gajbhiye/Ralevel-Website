// Student-experience audit FLOW-05: “changing direction” found nothing, and
// two results for “displacement” had the same line under them. Uses the real
// words of the edition, without a database.
import { describe, expect, it } from "vitest";
import { searchIndex, searchStudy, type StudyLink } from "@/lib/study-catalogue";
import { PHYSICS_9702_2025_2027 as EDITION, PHYSICS_9702_2025_2027_ASSOCIATIONS as ASSOCIATIONS } from "../editions/physics-9702-2025-2027";

const [plan] = ASSOCIATIONS.lessons;
const points = EDITION.chapters.flatMap((c) => c.topics).find((t) => t.id === "2.1")!.points;
const sections = plan.sections.map(
  (s): StudyLink => ({
    kind: "section",
    title: s.title,
    purpose: s.purpose,
    detail: "In 2.1 Equations of motion · Physics 9702 · Cambridge · AS Level",
    href: `/learn/x#${s.id}`,
    keywords: [...s.points.flatMap((id) => [id, points.find((p) => p.id === id)!.summary]), ...(s.searchTerms ?? [])].join(" "),
  }),
);
const items = searchIndex({ subjects: [], courses: [], topics: [], sections, decks: [] });
const found = (query: string) => searchStudy(items, query).map((item) => item.href.split("#")[1]);

describe("finding a section in a student's own words", () => {
  it("takes ordinary words for a reversal to the graphs", () => {
    for (const query of ["changing direction", "change of direction", "change direction", "reversal", "turning point", "going backwards", "9702 changing direction"]) {
      expect(found(query)[0], query).toBe("motion-graphs");
    }
    expect(found("highest point")[0]).toBe("free-fall");
  });

  it("still finds what the exact terms found, in the same order", () => {
    expect(found("displacement").slice(0, 2)).toEqual(["quantities", "motion-graphs"]);
    expect(found("motion graphs")[0]).toBe("motion-graphs");
    expect(found("suvat")).toEqual(["equations"]);
    expect(found("projectile")).toEqual(["projectiles"]);
    expect(found("2.1.9")).toEqual(["projectiles"]);
  });

  it("widens nothing else", () => {
    expect(found("direction momentum")).toEqual([]);
    expect(found("backwards wave")).toEqual([]);
    // A purpose is for reading. Its words never add a result.
    expect(found("sideways")).toEqual([]);
  });

  it("says something different about each section", () => {
    const said = plan.sections.map((s) => s.purpose);
    expect(said.every((text) => !!text && text.length <= 64)).toBe(true);
    expect(new Set(said).size).toBe(said.length);
  });
});
