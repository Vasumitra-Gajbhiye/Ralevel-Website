import { describe, expect, it } from "vitest";
import { isNavItemActive, moreItems, navListItems } from "../navigation-data";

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
      "Revision notes",
      "Past papers",
      "Flashcards",
      "Dashboard",
    ]);
    const more = moreItems.map((item) => item.href);
    for (const href of ["/resources", "/mcq-practice", "/scholarships", "/blogs", "/certificates", "/apply", "/about"]) {
      expect(more).toContain(href);
    }
    expect([...navListItems, ...moreItems].some((item) => item.href === "/learn")).toBe(false);
  });

  it("marks Revision notes as current inside a course", () => {
    expect(isNavItemActive("/learn/cambridge/as-level/physics/9702", "/notes")).toBe(true);
    expect(isNavItemActive("/notes", "/notes")).toBe(true);
    expect(isNavItemActive("/resources/physics", "/notes")).toBe(false);
  });
});
