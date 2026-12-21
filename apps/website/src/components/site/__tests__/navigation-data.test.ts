import { describe, expect, it } from "vitest";
import { navListItems } from "../navigation-data";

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
});
