import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { seedCourse } from "../content/__tests__/helpers";
import { seedItems } from "../content/seeds";
import { lessonHistory, lessonRevisions } from "../lessons";
import { lessonPages } from "../lessons/pages";
import type { LessonRevision } from "../lessons/types";
import { entry, KEY } from "./fixtures";

vi.mock("server-only", () => ({}));

const [, , third, fourth] = lessonHistory(KEY) as LessonRevision[];
const plan = entry.associations.lessons.find((l) => l.topicId === "2.1")!.sections;
const text = (lesson: LessonRevision) =>
  lesson.sections.find((s) => s.id === "motion-graphs")!.blocks.flatMap((b) => (b.id === "gradient-and-area" && b.kind === "text" ? b.md : [])).join();

describe("the fourth draft of the 2.1 lesson", () => {
  it("leaves revision 3 exactly as it was", () => {
    expect(createHash("sha256").update(JSON.stringify(third)).digest("hex").slice(0, 16)).toBe("a2f5a395013d8330");
  });

  it("is the newest, is still a draft, and changes one section only", () => {
    expect(lessonRevisions(KEY).map((l) => l.revision)).toEqual([4]);
    expect(fourth.review.status).toBe("unverified");
    expect(Object.keys(fourth.changes!)).toEqual(["motion-graphs"]);
    for (const section of third.sections) {
      const now = fourth.sections.find((s) => s.id === section.id);
      if (section.id === "motion-graphs") expect(now).not.toEqual(section);
      else expect(now).toEqual(section);
    }
    const item = seedItems(KEY).find((i) => i.kind === "section" && i.ref === "motion-graphs")!;
    expect(item.review).toEqual({ revision: 4, status: "waiting" });
    expect(seedCourse(KEY, { drafts: false }).lessons).toEqual([]);
  });

  it("changes one sentence, which names the graph by the title of the page it is on", () => {
    const [before, after] = [third, fourth].map((lesson) => text(lesson).split("\n"));
    expect(after).toHaveLength(before.length);
    expect(after.filter((line, i) => line !== before[i])).toHaveLength(1);
    expect(text(fourth)).not.toContain("the same line");
    const named = /graph from “(.+?)”/.exec(text(fourth))![1];
    expect(lessonPages(fourth, plan).map((p) => p.title)).toContain(named);
  });
});
