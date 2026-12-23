// A lesson as a list of short pages: what is on each, its address, and where
// links written when the lesson was one long page lead now.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { lessonHistory } from "../lessons";
import { anchorPages, explanationUrl, lessonPages, movedAnchors, sectionPages, TAKEN_ADDRESSES } from "../lessons/pages";
import { findEntry } from "../registry";
import { parseLessonUrl } from "../urls";

const KEY = "cambridge/physics/9702/2025-2027";
const [first, , third] = lessonHistory(KEY);
const entry = findEntry(KEY)!;
const plan = entry.associations.lessons.find((l) => l.topicId === "2.1")!.sections;
const served = { ...entry, lessons: [third] };
const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";

describe("a lesson's pages", () => {
  const pages = lessonPages(third, plan);

  it("gives every part of 2.1 a page, in the lesson's order", () => {
    expect(pages).toHaveLength(14);
    expect(new Set(pages.map((p) => p.id)).size).toBe(14);
    expect([...new Set(pages.map((p) => p.section))]).toEqual(third.sections.map((s) => s.id));
  });

  it("loses and repeats no block", () => {
    for (const section of third.sections) {
      const shown = sectionPages(section, "").flatMap((p) => p.blocks.map((b) => b.index));
      expect(shown, section.id).toEqual(section.blocks.flatMap((b, i) => (b.kind === "goal" ? [] : [i])));
    }
  });

  it("makes a section that isn't divided one page, under the section's own name", () => {
    const old = lessonPages(first, plan);
    expect(old.map((p) => [p.id, p.title])).toEqual(first.sections.map((s) => [s.id, plan.find((x) => x.id === s.id)!.title]));
  });

  it("keeps what is written before the first part, on the first page", () => {
    const [page] = sectionPages({ id: "s", blocks: [{ kind: "text", md: "Before." }, { kind: "goal", id: "one", title: "One", done: "D." }, { kind: "text", md: "After." }] }, "S");
    expect(page.blocks.map((b) => b.index)).toEqual([0, 2]);
  });

  it("has an address the site reads back as the same page, and none that is already taken", () => {
    for (const { id } of pages) {
      expect(TAKEN_ADDRESSES).not.toContain(id);
      expect(parseLessonUrl(explanationUrl(served, "2.1", id))).toMatchObject({ page: id });
    }
  });
});

describe("links to one explanation", () => {
  it("open the page that holds it, at its place", () => {
    expect(explanationUrl(served, "2.1", "area-with-signs")).toBe(`${LESSON}/area-and-direction#area-with-signs`);
    expect(explanationUrl(served, "2.1", "area-and-direction")).toBe(`${LESSON}/area-and-direction`);
    expect(explanationUrl(served, "2.1", "motion-graphs")).toBe(`${LESSON}/${sectionPages(third.sections.find((s) => s.id === "motion-graphs")!, "")[0].id}`);
    expect(explanationUrl(served, "2.1", "area-with-signs", true)).toBe(`${LESSON}/area-and-direction?syllabus=2025-2027#area-with-signs`);
  });

  it("fall back to the lesson when the explanation is gone", () => {
    expect(explanationUrl(served, "2.1", "long-gone")).toBe(`${LESSON}#long-gone`);
    expect(explanationUrl(entry, "2.1", "motion-graphs")).toBe(`${LESSON}#motion-graphs`);
  });

  it("send every older address on: each block and each question", () => {
    const moved = movedAnchors(third, { "p21-robot": "area-and-direction" }, (page) => `/x/${page}`);
    for (const block of third.sections.flatMap((s) => s.blocks)) if (block.id) expect(moved, block.id).toHaveProperty([block.id]);
    expect(moved["area-with-signs"]).toBe("/x/area-and-direction#area-with-signs");
    expect(moved["area-and-direction"]).toBe("/x/area-and-direction");
    expect(moved["check-p21-robot"]).toBe("/x/area-and-direction#check-p21-robot");
    // A section's own anchor is a place on the lesson's list, so it stays put.
    expect(moved).not.toHaveProperty(["motion-graphs"]);
    expect(Object.values(anchorPages(third)).every((page) => lessonPages(third, plan).some((p) => p.id === page))).toBe(true);
  });
});
