import { describe, expect, it } from "vitest";
import { resolveLesson, sectionAnchors } from "../adapter";
import { entry, LEGACY_2_1_MARKDOWN } from "./fixtures";

const anchorsFor = (markdown: string) =>
  sectionAnchors(resolveLesson(entry, "2.1", { detailedNotesMarkdown: markdown })!);

describe("sectionAnchors", () => {
  it("gives one anchor per section, on its first heading", () => {
    const anchors = anchorsFor(LEGACY_2_1_MARKDOWN);
    expect(anchors).toEqual({
      "key quantities": "quantities",
      "graphical representation": "motion-graphs",
      "equations of uniformly accelerated motion": "equations",
      "free fall": "free-fall",
      "motion in perpendicular directions": "projectiles",
    });
    expect(new Set(Object.values(anchors)).size).toBe(5);
  });

  it("falls through to the next heading when a section's first is missing", () => {
    const without = LEGACY_2_1_MARKDOWN.replace("### Free Fall\n\n", "").replace("### Key Quantities\n\n", "");
    const anchors = anchorsFor(without);
    // The heading with maths is matched without its dollar signs.
    expect(anchors["experimental determination of g"]).toBe("free-fall");
    expect(anchors["definitions and relationships"]).toBe("quantities");
    expect(anchors["free fall"]).toBeUndefined();
    expect(Object.values(anchors).filter((id) => id === "free-fall")).toHaveLength(1);
  });

  it("omits a section whose headings are all missing", () => {
    const anchors = anchorsFor("## Equations of motion\n\n### Free Fall");
    expect(anchors).toEqual({ "free fall": "free-fall" });
  });
});
