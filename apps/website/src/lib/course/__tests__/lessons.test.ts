import katex from "katex";
import { describe, expect, it, vi } from "vitest";
import { lessonRevisions } from "../lessons";
import { sortBySyllabusId } from "../ids";
import { motion, V_MAX, T_MAX } from "../motion-graph";
import { lessonNeighbours, publishedView } from "../view";
import { entry, KEY } from "./fixtures";

vi.mock("server-only", () => ({}));

const lessonOf = (key: string, topic: string) => lessonRevisions(key as typeof KEY).find((l) => l.topicId === topic) ?? null;
const lesson = lessonOf(KEY, "2.1")!;
const plan = entry.associations.lessons.find((l) => l.topicId === "2.1")!;
/** Every string in the revision, wherever it is nested. */
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

describe("the 2.1 lesson revision", () => {
  it("is found only for its own edition and topic", () => {
    expect(lesson.course).toBe(KEY);
    expect(lessonOf("cambridge/physics/9702/2028-2030", "2.1")).toBeNull();
    expect(lessonOf(KEY, "2.2")).toBeNull();
  });

  it("has the planned sections in order, so anchors and bookmarks work", () => {
    expect(lesson.sections.map((s) => s.id)).toEqual(plan.sections.map((s) => s.id));
    expect(new Set(plan.sections.flatMap((s) => s.points)).size).toBe(9);
  });

  it("asks a prediction whose answer comes from the graph", () => {
    const blocks = lesson.sections.flatMap((s) => s.blocks).filter((b) => b.kind === "motion-graph");
    expect(blocks).toHaveLength(1);
    for (const { graph, prediction } of blocks) {
      const m = motion(graph);
      expect(prediction.answer).toBe(m.displacement);
      const values = prediction.choices.map((c) => c.value);
      expect(new Set(values).size).toBe(values.length);
      // The two mix-ups the lesson is about: distance and gradient.
      expect(values).toEqual(expect.arrayContaining([m.displacement, m.distance, m.acceleration]));
      const next = motion({ ...graph, end: prediction.next.end });
      expect(next.distance).toBe(next.displacement);
    }
  });

  it("is not presented as approved", () => {
    expect(lesson.review.status).not.toBe("approved");
  });

  it("gives every section an explanation, something to work through or see, and a full quick view", () => {
    for (const { id, blocks, quick } of lesson.sections) {
      const kinds = new Set(blocks.map((b) => b.kind));
      expect(kinds.has("text"), id).toBe(true);
      expect(kinds.has("example"), id).toBe(true);
      expect(kinds.has("trap"), id).toBe(true);
      expect(quick.points.length, id).toBeGreaterThanOrEqual(3);
      expect(quick.trap && quick.recall.prompt && quick.recall.answer, id).toBeTruthy();
    }
  });

  it("has maths that KaTeX accepts", () => {
    const formulas = lesson.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "formula" ? [b.tex] : [])));
    const inline = strings(lesson).flatMap((text) =>
      [...text.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g)].map((m) => m[1] ?? m[2]),
    );
    expect(inline.length).toBeGreaterThan(80);
    for (const tex of [...formulas, ...inline]) {
      expect(() => katex.renderToString(tex, { throwOnError: true, displayMode: true }), tex).not.toThrow();
    }
  });

  it("uses only graphs that fit the drawn axes", () => {
    const graphs = lesson.sections.flatMap((s) => s.blocks.flatMap((b) => ("graph" in b && b.graph ? [b.graph] : [])));
    expect(graphs).toHaveLength(2);
    for (const { start, end, duration } of graphs) {
      expect(Math.max(Math.abs(start), Math.abs(end))).toBeLessThanOrEqual(V_MAX);
      expect(duration).toBeGreaterThan(0);
      expect(duration).toBeLessThanOrEqual(T_MAX);
    }
  });
});

describe("lessonNeighbours", () => {
  const rows = ["1.4", "2.1", "3.1", "10.1"].map((topicId) => ({
    topicId,
    title: `Topic ${topicId}`,
    slug: `t-${topicId.replace(".", "-")}`,
    chapterSlug: `c-${topicId.split(".")[0]}`,
    chapterTitle: `Chapter ${topicId.split(".")[0]}`,
  }));
  const view = publishedView(
    { board: "cambridge", level: "as-level", subject: "physics", code: "9702", href: "/x" },
    sortBySyllabusId(rows, (r) => r.topicId),
  );

  it("crosses chapters in syllabus order", () => {
    const { previous, next } = lessonNeighbours(view, "2.1");
    expect([previous?.id, next?.id]).toEqual(["1.4", "3.1"]);
    expect(lessonNeighbours(view, "3.1").next?.id).toBe("10.1");
  });

  it("stops at both ends and ignores unknown lessons", () => {
    expect(lessonNeighbours(view, "1.4").previous).toBeUndefined();
    expect(lessonNeighbours(view, "10.1").next).toBeUndefined();
    expect(lessonNeighbours(view, "9.9")).toEqual({});
  });
});
