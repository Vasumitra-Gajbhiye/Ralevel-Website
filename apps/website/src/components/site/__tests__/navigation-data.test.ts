import { describe, expect, it } from "vitest";
import { navItemsFor } from "../navigation-data";

describe("navItemsFor", () => {
  it("shows My study right after Flashcards when signed in", () => {
    const titles = navItemsFor(true).map((item) => item.title);
    expect(titles.slice(titles.indexOf("Flashcards"), titles.indexOf("Flashcards") + 2)).toEqual([
      "Flashcards",
      "My study",
    ]);
  });

  it("hides My study when signed out", () => {
    const signedOut = navItemsFor(false);
    expect(signedOut.map((item) => item.href)).not.toContain("/study");
    expect(signedOut).toHaveLength(navItemsFor(true).length - 1);
  });
});
