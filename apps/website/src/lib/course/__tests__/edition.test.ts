import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { compareSyllabusIds } from "../ids";
import { lessonRevisions } from "../lessons";
import { LEGACY_ROUTES } from "../legacy-routes";
import { COURSE_ENTRIES } from "../registry";
import { isSectionId } from "../urls";
import { entry, KEY } from "./fixtures";

vi.mock("server-only", () => ({}));

const { edition, associations } = entry;
const topics = edition.chapters.flatMap((chapter) => chapter.topics.map((topic) => ({ chapter, topic })));

describe("the 9702 2025–2027 edition", () => {
  it("has the syllabus's 25 chapters and 76 topics in official order", () => {
    expect(edition.chapters.map((c) => c.id)).toEqual(Array.from({ length: 25 }, (_, i) => String(i + 1)));
    expect(topics).toHaveLength(76);
    for (const chapter of edition.chapters) {
      const ids = chapter.topics.map((t) => t.id);
      expect([...ids].sort(compareSyllabusIds), chapter.id).toEqual(ids);
      for (const id of ids) expect(id.startsWith(`${chapter.id}.`), id).toBe(true);
    }
    expect(new Set(topics.map(({ topic }) => topic.id)).size).toBe(76);
  });

  it("puts topics 1–11 in AS and 12–25 in the additional stage", () => {
    for (const chapter of edition.chapters) {
      expect(chapter.stage, chapter.id).toBe(Number(chapter.id) <= 11 ? "as" : "a2");
    }
    expect(edition.stages.map((s) => [s.id, s.papers])).toEqual([
      ["as", ["1", "2", "3"]],
      ["a2", ["4", "5"]],
    ]);
  });

  it("lists the nine 2.1 outcomes with their own numbers", () => {
    const kinematics = topics.find(({ topic }) => topic.id === "2.1")!.topic;
    expect(kinematics.points.map((p) => p.id)).toEqual(
      Array.from({ length: 9 }, (_, i) => `2.1.${i + 1}`),
    );
    expect(kinematics.points.every((p) => p.summary.trim().length > 10)).toBe(true);
  });

  it("claims no approval without a named reviewer and reference", () => {
    const reviews = [
      edition.structureReview,
      ...topics.map(({ topic }) => topic.pointsReview),
      ...associations.routes.map((r) => r.review),
      ...associations.lessons.map((l) => l.review),
      ...associations.headings.map((h) => h.review),
      ...associations.outlineSnapshots.map((s) => s.review),
    ];
    for (const review of reviews) {
      if (review.status === "approved") {
        expect(review.reviewer.trim() && review.reference.trim()).toBeTruthy();
      }
    }
    // Phase 1 adds no approvals. Change this only with a reviewer's sign-off.
    expect(reviews.filter((r) => r.status === "approved")).toHaveLength(0);
    expect(edition.selectable).toBe(false);
  });

  it("has exactly one default edition per course", () => {
    const defaults = COURSE_ENTRIES.filter(
      (e) => e.isDefault && e.edition.code === "9702" && e.edition.board === "cambridge",
    );
    expect(defaults).toHaveLength(1);
  });
});

describe("associations", () => {
  it("routes only topics in the edition, each to a unique URL", () => {
    const known = new Set(topics.map(({ topic }) => topic.id));
    for (const route of associations.routes) expect(known.has(route.topicId), route.topicId).toBe(true);
    const urls = associations.routes.map((r) => `${r.level}/${r.chapterSlug}/${r.slug}`);
    expect(new Set(urls).size).toBe(urls.length);
    expect(new Set(associations.routes.map((r) => r.topicId)).size).toBe(associations.routes.length);
    for (const route of associations.routes) {
      expect(route.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(route.chapterSlug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("uses one chapter slug per chapter", () => {
    for (const chapter of edition.chapters) {
      const slugs = new Set(
        associations.routes.filter((r) => chapter.topics.some((t) => t.id === r.topicId)).map((r) => r.chapterSlug),
      );
      expect(slugs.size, chapter.id).toBeLessThanOrEqual(1);
    }
  });

  it("teaches every 2.1 point in a section with a stable anchor", () => {
    const plan = associations.lessons.find((l) => l.topicId === "2.1")!;
    const ids = plan.sections.map((s) => s.id);
    expect(ids).toEqual(["quantities", "motion-graphs", "equations", "free-fall", "projectiles"]);
    expect(ids.every(isSectionId)).toBe(true);
    const taught = new Set(plan.sections.flatMap((s) => s.points));
    expect([...taught].sort(compareSyllabusIds)).toEqual(
      Array.from({ length: 9 }, (_, i) => `2.1.${i + 1}`),
    );
  });

  it("names the block that explains, and the one that shows, every 2.1 point", () => {
    const plan = associations.lessons.find((l) => l.topicId === "2.1")!;
    const lesson = lessonRevisions(KEY).find((l) => l.topicId === "2.1")!;
    expect(Object.keys(plan.evidence!).sort(compareSyllabusIds)).toEqual(Array.from({ length: 9 }, (_, i) => `2.1.${i + 1}`));
    for (const [point, { section, explain, example }] of Object.entries(plan.evidence!)) {
      expect(plan.sections.find((s) => s.id === section)!.points, point).toContain(point);
      const blocks = lesson.sections.find((s) => s.id === section)!.blocks;
      expect(blocks.map((b) => b.id), point).toContain(explain);
      expect(["example", "figure", "steps", "motion-graph"], point).toContain(blocks.find((b) => b.id === example)?.kind);
    }
  });

  it("maps headings only to sections that exist", () => {
    for (const heading of associations.headings) {
      const plan = associations.lessons.find((l) => l.topicId === heading.topicId);
      expect(plan, heading.heading).toBeDefined();
      if (heading.section !== null) {
        expect(plan!.sections.some((s) => s.id === heading.section), heading.heading).toBe(true);
      }
    }
  });
});

describe("legacy route matrix", () => {
  const app = path.resolve(__dirname, "../../../app");
  const learn = path.join(app, "(others)/learn");

  const pages = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) return pages(full);
      return name === "page.tsx" ? [path.relative(app, full)] : [];
    });

  it("lists every page under /learn", () => {
    const listed = new Set(LEGACY_ROUTES.map((r) => r.file));
    for (const page of pages(learn)) {
      // Kept copies of listed pages, for addresses with options. Nobody can open one by its own address.
      const kept = "(others)/learn/with/[options]/";
      expect(listed.has(page.replace(kept, "(others)/learn/")), page).toBe(true);
    }
  });

  it("points only at files that exist", () => {
    for (const route of LEGACY_ROUTES) expect(existsSync(path.join(app, route.file)), route.file).toBe(true);
  });
});
