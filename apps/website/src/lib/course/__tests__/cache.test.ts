// Phase 7.5.6b, audit A15.
import { revalidateTag } from "next/cache";
import { describe, expect, it } from "vitest";
import { COURSE_REVALIDATE, LEGACY_TAG, REVIEWED_REVALIDATE, courseTag, courseTags } from "../cache";

describe("what course pages remember", () => {
  it("keeps every read of an older topic record for one hour, as search always did", () => {
    expect(COURSE_REVALIDATE).toBe(3600);
  });

  it("keeps what is approved or hidden for five minutes at most, as the owner agreed", () => {
    expect(REVIEWED_REVALIDATE).toBeLessThanOrEqual(300);
  });

  it("files a course's pages under the older records' tag and its own", () => {
    expect(courseTags("cambridge/physics/9702/2025-2027")).toEqual(["curriculum", "course:cambridge/physics/9702/2025-2027"]);
    expect(courseTag("a/b")).toBe("course:a/b");
    expect(LEGACY_TAG).toBe("curriculum");
  });
});

describe("why a script cannot refresh the site", () => {
  // scripts/invalidate-cache.ts calls this from the command line. Outside a running
  // server there is nothing for it to act on, so it stops here before doing anything.
  // That is why the refresh is a staff route inside the site.
  it("is refused outside a request to the running server", () => {
    expect(() => revalidateTag("curriculum", "max")).toThrow(/static generation store missing/);
  });
});
