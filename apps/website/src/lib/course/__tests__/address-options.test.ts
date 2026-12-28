import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keptAt, PLAIN, readOptions } from "../address-options";
import { COURSE_ENTRIES } from "../registry";
import { courseSettings } from "../settings";
import { parseLessonUrl } from "../urls";

const COURSE = "/learn/cambridge/as-level/physics/9702";
const TOPIC = `${COURSE}/kinematics/equations-of-motion`;
const at = (href: string, off = false) => {
  const url = new URL(href, "https://x.invalid");
  return keptAt(url.pathname, url.searchParams, off);
};

describe("where a page is kept", () => {
  it("is its own address when nothing is asked for", () => {
    for (const href of [COURSE, `${COURSE}/kinematics`, TOPIC, `${TOPIC}/gradient`, "/practice", "/revision-notes", "/notes", "/"]) expect([href, at(href)]).toEqual([href, null]);
    // Things pages don't read, such as a link's own tracking.
    for (const query of ["utm_source=discord", "view=full", "view", "view=quick&view=full", "from=x"]) expect([query, at(`${TOPIC}?${query}`)]).toEqual([query, null]);
  });

  it.each([
    [`${COURSE}?syllabus=2025-2027`, "2025-2027", { syllabus: "2025-2027" }],
    [`${COURSE}/kinematics?syllabus=2025-2027`, "2025-2027", { syllabus: "2025-2027" }],
    [`${TOPIC}?view=quick`, "quick", { view: "quick" }],
    [`${TOPIC}?view=quick&utm_source=x`, "quick", { view: "quick" }],
    [`${TOPIC}?syllabus=2025-2027&view=quick`, "2025-2027_quick", { syllabus: "2025-2027", view: "quick" }],
    [`${TOPIC}/gradient?syllabus=2025-2027`, "2025-2027", { syllabus: "2025-2027" }],
    [`${TOPIC}?syllabus=2028-2030`, "unknown", { syllabus: "unknown" }],
    [`${TOPIC}?syllabus=2028-2030&view=quick`, "unknown_quick", { syllabus: "unknown", view: "quick" }],
    // Never read as the site's own exam years.
    [`${COURSE}?syllabus=`, "unknown", { syllabus: "unknown" }],
    [`${COURSE}?syllabus=2025-2027&syllabus=2025-2027`, "unknown", { syllabus: "unknown" }],
    [`${COURSE}?syllabus=../../admin`, "unknown", { syllabus: "unknown" }],
  ])("%s", (href, part, options) => {
    expect(at(href)).toEqual({ pathname: `/learn/with/${part}${new URL(href, "https://x.invalid").pathname.slice(6)}`, query: false });
    expect(readOptions(part)).toEqual(options);
  });

  it("keeps few copies: a view only changes a topic, and other courses have no options", () => {
    for (const href of [COURSE, `${COURSE}/kinematics`, `${TOPIC}/gradient`]) expect(at(`${href}?view=quick`)).toBeNull();
    for (const href of ["/learn/cambridge/as-level/chemistry/9701", "/learn/ocr/as-level/physics/9702", "/learn/cambridge/as-level/physics", "/learn/cambridge", `${TOPIC}/a/b`]) {
      expect(at(`${href}?syllabus=2025-2027`)).toBeNull();
      expect(at(href, true)).toBeNull();
    }
  });

  it("sends practice with a query to the page that reads it, query and all", () => {
    expect(at("/practice?topic=2.1")).toEqual({ pathname: "/practice/setup", query: true });
    expect(at("/practice/session?topic=2.1")).toBeNull();
  });

  it("while the course is switched off, is never the address it was kept at before", () => {
    for (const query of ["", "?syllabus=2025-2027", "?view=quick", "?syllabus=1999-2001"]) {
      for (const href of [COURSE, "/learn/cambridge/a-level/physics/9702", `${COURSE}/kinematics`, TOPIC, `${TOPIC}/gradient`]) {
        expect(at(href + query, true)).toEqual({ pathname: `/learn/with/off${href.slice(6)}`, query: false });
      }
    }
    // With the course off, an address's options mean nothing.
    expect(readOptions("off")).toEqual({});
    expect(at("/revision-notes", true)).toEqual({ pathname: "/revision-notes/off", query: false });
    expect(at("/practice", true)).toEqual({ pathname: "/practice/setup", query: true });
  });

  it("doesn't open a kept copy by its own address", () => {
    for (const href of ["/learn/with/quick/cambridge/as-level/physics/9702/kinematics/equations-of-motion", "/learn/with/off/cambridge", "/revision-notes/off"]) {
      expect(at(href)).toEqual({ pathname: "/learn/with", query: false });
    }
  });

  it("reads nothing it didn't write", () => {
    for (const part of ["", "_", "quick_quick", "2028-2030", "unknown_2025-2027", "2025-2027_full", "off_quick", "Quick"]) expect([part, readOptions(part)]).toEqual([part, null]);
  });
});

describe("what it says about the site", () => {
  it("knows every course that has options, and their exam years", () => {
    // Another edition needs its course and years adding to address-options before its links work.
    for (const { edition } of COURSE_ENTRIES) {
      const href = `/learn/${edition.board}/as-level/${edition.subject}/${edition.code}`;
      expect(at(`${href}?syllabus=${edition.years}`)?.pathname).toContain(`/with/${edition.years}/`);
      expect(edition.years).toBe(courseSettings.years);
    }
  });

  it("leaves alone every page that sits beside a chapter, topic or lesson page", () => {
    const root = path.resolve(__dirname, "../../../app/(others)/learn/[board]/[level]/[subject]/[subjectCode]");
    const beside = (folder: string) =>
      readdirSync(path.join(root, folder), { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("[") && d.name !== "components")
        .map((d) => d.name)
        .sort();
    expect(beside("")).toEqual([...PLAIN.chapter]);
    expect(beside("[chapter]")).toEqual([...PLAIN.topic]);
    expect(beside("[chapter]/[topic]")).toEqual([...PLAIN.page]);
    for (const href of [`${COURSE}/glossary`, `${COURSE}/kinematics/flashcards`, `${COURSE}/kinematics/flashcards/set-1`, `${COURSE}/kinematics/practice/topic-mcq-questions`, `${TOPIC}/mcq-practice`]) {
      expect([href, at(`${href}?syllabus=2025-2027`, true)]).toEqual([href, null]);
    }
  });

  it("can never be mistaken for a lesson's address", () => {
    expect(parseLessonUrl("/learn/with/quick/cambridge/as-level/physics/9702/kinematics/equations-of-motion")).toBeNull();
  });
});
