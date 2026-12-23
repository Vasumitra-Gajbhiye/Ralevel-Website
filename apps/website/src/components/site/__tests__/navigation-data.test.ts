import { describe, expect, it } from "vitest";
import { isNavItemActive, moreItems, moreItemsFor, navListItems } from "../navigation-data";

describe("study navigation", () => {
  it("places one study dashboard directly after Flashcards", () => {
    const index = navListItems.findIndex((item) => item.href === "/flashcards");
    expect(index).toBeGreaterThanOrEqual(0);
    expect(navListItems[index + 1]).toEqual({
      title: "Dashboard",
      href: "/dashboard",
    });
    expect(
      navListItems.filter(({ href }) =>
        ["/study", "/dashboard"].includes(href),
      ),
    ).toHaveLength(1);
  });

  it("follows the planned order and keeps every secondary page in More", () => {
    expect(navListItems.map((item) => item.title)).toEqual([
      "Home",
      "Notes",
      "Resources",
      "Flashcards",
      "Dashboard",
    ]);
    const more = moreItems.map((item) => item.href);
    for (const href of ["/revision-notes", "/past-papers", "/mcq-practice", "/scholarships", "/blogs", "/certificates", "/apply", "/about"]) {
      expect(more).toContain(href);
    }
    expect([...navListItems, ...moreItems].some((item) => item.href === "/learn")).toBe(false);
  });

  it("opens the new practice page only where a course has its own questions", () => {
    const practice = (on: boolean) => moreItemsFor(on).find((item) => item.title === "Practice")?.href;
    expect(practice(false)).toBe("/mcq-practice");
    expect(practice(true)).toBe("/practice");
    expect(moreItemsFor(true)).toHaveLength(moreItems.length);
    for (const path of ["/practice", "/practice/session", "/mcq-practice", "/theory-practice"]) {
      expect(isNavItemActive(path, "/practice"), path).toBe(true);
    }
    expect(isNavItemActive("/practice", "/mcq-practice")).toBe(false);
  });

  it("marks Notes as current inside a course", () => {
    expect(isNavItemActive("/learn/cambridge/as-level/physics/9702", "/notes")).toBe(true);
    expect(isNavItemActive("/notes", "/notes")).toBe(true);
    // The revision notes have their own link, so only one is ever current.
    expect(isNavItemActive("/revision-notes", "/notes")).toBe(false);
    expect(isNavItemActive("/revision-notes", "/revision-notes")).toBe(true);
    expect(isNavItemActive("/resources/physics", "/notes")).toBe(false);
  });
});
