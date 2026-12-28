import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ArticleSkeleton, ScholarshipSkeleton } from "../community";
import { skeletonFor } from "../for-route";
import { ChapterSkeleton, CourseSkeleton, DeckSkeleton, HomeSkeleton, LessonSkeleton, LinksSkeleton, QuestionSkeleton, RevisionNotesSkeleton } from "../study";

const course = "/learn/cambridge/as-level/physics/9702";

describe("skeletonFor", () => {
  it.each([
    ["/", HomeSkeleton],
    ["/learn/cambridge", LinksSkeleton],
    [course, CourseSkeleton],
    [`${course}/glossary`, LinksSkeleton],
    [`${course}/kinematics`, ChapterSkeleton],
    [`${course}/kinematics/flashcards`, LinksSkeleton],
    [`${course}/kinematics/practice/topic-mcq-questions/set-1`, QuestionSkeleton],
    [`${course}/kinematics/equations-of-motion`, LessonSkeleton],
    [`${course}/kinematics/equations-of-motion/gradient`, LessonSkeleton],
    ["/flashcards/physics/waves", DeckSkeleton],
    ["/revision-notes", RevisionNotesSkeleton],
    ["/blogs/v2/how-to-revise", ArticleSkeleton],
    ["/scholarships/universities/mit", ScholarshipSkeleton],
  ])("%s has its own outline", (to, outline) => expect(skeletonFor(to, "/team")).toBe(outline));

  it("leaves the page alone when it has nothing to draw", () => {
    expect(skeletonFor("/somewhere-new", "/team")).toBeNull();
    expect(skeletonFor("/team", "/team")).toBeNull();
  });

  it("keeps the list in place between the pages of one topic", () => {
    const topic = `${course}/kinematics/equations-of-motion`;
    expect(skeletonFor(`${topic}/gradient`, `${topic}/area`)).toBeNull();
    expect(skeletonFor(topic, `${topic}/area`)).toBeNull();
    expect(skeletonFor(`${course}/kinematics/projectiles`, `${topic}/area`)).toBe(LessonSkeleton);
  });
});

/** Every page address under src/app, with the folder it lives in. */
const APP = path.resolve(__dirname, "../../../app");
const pages = readdirSync(APP, { recursive: true, encoding: "utf8" })
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => /(^|\/)page\.tsx$/.test(file));
const loadings = new Set(
  readdirSync(APP, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => /(^|\/)loading\.tsx$/.test(file))
    .map((file) => path.posix.dirname(file)),
);
const address = (file: string) =>
  "/" +
  path.posix
    .dirname(file)
    .split("/")
    .filter((part) => part !== "." && !/^\(.*\)$/.test(part))
    .map((part) => part.replace(/^\[.*\]$/, "example"))
    .join("/");
/** The folders whose loading.tsx would be wrapped round this page. */
const wrapped = (file: string) => {
  const folders = path.posix.dirname(file).split("/");
  return folders.some((_, i) => loadings.has(folders.slice(0, i + 1).join("/")));
};

describe("the pages of the site", () => {
  // Where the proxy keeps the page for an address with options. No browser is ever at these: see lib/course/address-options.
  const kept = /\/(learn\/with|practice\/setup|revision-notes\/off)\//;
  const site = pages.filter((file) => /^\((others|home)\)\//.test(file) && !kept.test(file)).map((file) => ({ file, to: address(file) }));

  // Both at once would show two outlines, and loading.tsx is what these pages are kept out of.
  it.each(site.filter(({ to }) => skeletonFor(to, "/nowhere")))("$to is not also behind a loading.tsx", ({ file }) =>
    expect(wrapped(file)).toBe(false),
  );

  // A new page needs one or the other. These only send people on, or have nothing to wait for.
  const without = [
    "/success",
    "/canceled",
    "/certificates",
    "/study",
    "/testBuild",
    "/practice/rehearsal-check",
    "/learn/example/example/example",
    "/learn/example/example/example/example/example/example/flashcards/example",
    "/blogs/v2/preview/example",
  ];
  it.each(site.filter(({ to }) => !without.includes(to)))("$to has an outline", ({ file, to }) =>
    expect(wrapped(file) || skeletonFor(to, "/nowhere") !== null).toBe(true),
  );

  // Lessons must read without JavaScript, and a page that isn't there must answer 404.
  it.each(pages.filter((file) => /\/learn\/|\/resources\/\[slug\]|\/blogs\/\[slug\]/.test(file)))("%s is sent whole", (file) =>
    expect(wrapped(file)).toBe(false),
  );
});
