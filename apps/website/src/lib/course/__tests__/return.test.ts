// Phase 7.5.4, audit A19: the way back from the library travels in the link.
// Only an address of a course page on this site may ever become a link.
import { describe, expect, it } from "vitest";
import { returnPath, withReturn } from "../return";

const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";

describe("returnPath", () => {
  it("accepts a course, a chapter and a lesson", () => {
    for (const path of [
      "/learn/cambridge/as-level/physics/9702",
      "/learn/cambridge/as-level/physics/9702/kinematics",
      LESSON,
      `${LESSON}/area-and-direction#area-with-signs`,
      `${LESSON}?view=quick`,
      `${LESSON}?syllabus=2025-2027&view=quick`,
      `${LESSON}#motion-graphs`,
      `${LESSON}?view=quick#motion-graphs`,
    ]) {
      expect(returnPath(path), path).toBe(path);
    }
  });

  it("drops anything that isn't one", () => {
    for (const value of [
      null,
      undefined,
      "",
      "https://example.com/learn/cambridge/as-level/physics/9702",
      "//example.com/learn/cambridge/as-level/physics/9702",
      "/\\example.com",
      "javascript:alert(1)",
      "/learn",
      "/learn/cambridge/as-level/physics",
      "/admin/courses/physics-9702/coverage",
      "/dashboard",
      `${LESSON}/a-page/extra`,
      `${LESSON}?next=https://example.com`,
      `${LESSON}?view=quick&from=${LESSON}`,
      `${LESSON}/../../../../admin`,
      `${LESSON}#<script>`,
      `${LESSON}%0d%0a`,
      " " + LESSON,
      LESSON + "/a/b/c",
      "/learn/" + "a".repeat(400),
    ]) {
      expect(returnPath(value), String(value)).toBeNull();
    }
  });
});

describe("withReturn", () => {
  it("adds the place to a library link, before its fragment", () => {
    expect(withReturn("/flashcards/physics", LESSON)).toBe(`/flashcards/physics?from=${encodeURIComponent(LESSON)}`);
    expect(withReturn("/resources/physics?board=CAIE#papers", LESSON)).toBe(
      `/resources/physics?board=CAIE&from=${encodeURIComponent(LESSON)}#papers`,
    );
  });

  it("survives a round trip through the address bar", () => {
    const href = withReturn("/resources/physics?board=CAIE#papers", `${LESSON}?view=quick#free-fall`);
    const from = new URL(href, "https://ralevel.test").searchParams.get("from");
    expect(returnPath(from)).toBe(`${LESSON}?view=quick#free-fall`);
  });

  it("leaves the link alone without a course address", () => {
    expect(withReturn("/flashcards/physics", undefined)).toBe("/flashcards/physics");
    expect(withReturn("/flashcards/physics", "https://example.com")).toBe("/flashcards/physics");
  });
});
