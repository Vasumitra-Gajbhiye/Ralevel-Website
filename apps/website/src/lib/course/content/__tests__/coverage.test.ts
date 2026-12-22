import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { questionBanks } from "../../questions";
import { checkRefs } from "../../questions/placed";
import { findEntry } from "../../registry";
import { inFilter, pointCoverage, reviewTime } from "../coverage";
import { seedItems } from "../seeds";
import type { Item, SectionBody } from "../types";
import { approve, hideItem } from "../workflow";
import { at, reviewer } from "./helpers";

const KEY = "cambridge/physics/9702/2025-2027" as const;
const entry = findEntry(KEY)!;
const bank = questionBanks(KEY)[0];
const cover = (items: readonly Item[], more = {}) => pointCoverage(entry, bank, items, "2.1", more);
const approveAll = (items: readonly Item[], when = at(0)) => items.map((i) => approve(i, reviewer, { revision: i.revisions.at(-1)!.revision, seconds: 60 }, when));
const seeds = seedItems(KEY);

describe("pointCoverage", () => {
  it("calls nothing ready before a person has approved it", () => {
    const points = cover(seeds);
    expect(points).toHaveLength(9);
    expect(points.every((p) => !p.ready && p.parts.every((part) => part.state !== "ready"))).toBe(true);
    expect(points.every((p) => inFilter(p, "waiting"))).toBe(true);
  });

  it("is ready only when every part is approved, with two independent practice questions", () => {
    const points = cover(approveAll(seeds));
    for (const point of points) {
      const practice = point.parts.find((p) => p.key === "practice")!;
      expect(practice.need).toBe(2);
      expect(point.ready).toBe(point.parts.filter((p) => p.key !== "cards").every((p) => p.state === "ready"));
      if (practice.written < 2) expect(point.ready).toBe(false);
    }
    expect(points.some((p) => p.ready)).toBe(true);
  });

  it("has everything written for all nine points of 2.1", () => {
    for (const point of cover(seeds)) {
      const missing = point.parts.filter((p) => p.key !== "cards" && p.state === "missing").map((p) => p.key);
      expect(missing, point.id).toEqual([]);
    }
    expect(cover(approveAll(seeds)).every((p) => p.ready)).toBe(true);
  });

  it("counts a lesson question only for the point it is about", () => {
    const [robot] = bank.checks["motion-graphs"].filter((c) => c.question === "p21-tangent-cyclist");
    const without = { ...bank, checks: { ...bank.checks, "motion-graphs": bank.checks["motion-graphs"].filter((c) => c !== robot) } };
    const points = pointCoverage(entry, without, approveAll(seeds), "2.1");
    expect(points.filter((p) => !p.ready).map((p) => p.id)).toEqual(["2.1.4"]);
  });

  it("notices when the block that teaches a point is gone", () => {
    const items = seeds.map((item) => {
      if (item.ref !== "free-fall") return item;
      return { ...item, revisions: item.revisions.map((r) => ({ ...r, body: { ...r.body, blocks: (r.body as SectionBody).blocks.filter((b) => b.id !== "sample-readings") } })) } as Item;
    });
    const point = cover(items).find((p) => p.id === "2.1.8")!;
    expect(point.parts.find((p) => p.key === "example")!.state).toBe("missing");
    expect(point.parts.find((p) => p.key === "notes")!.state).toBe("waiting");
  });

  it("never counts the question kept for later, or the one in the lesson, as practice", () => {
    const kept = new Set([...checkRefs(bank), ...Object.values(bank.reserves)]);
    for (const point of cover(seeds)) {
      const practice = point.parts.find((p) => p.key === "practice")!;
      expect(practice.items.some((i) => kept.has(i.ref))).toBe(false);
    }
  });

  it("marks questions as out of date when their notes are approved again later", () => {
    const items = approveAll(seeds).map((item) =>
      item.ref === "quantities" ? { ...item, approvals: [...item.approvals, { ...item.approvals[0], revision: 2, at: at(5) }], revisions: [...item.revisions, { ...item.revisions[0], revision: 2 }] } : item,
    );
    const point = cover(items)[0];
    expect(point.ready).toBe(false);
    expect(inFilter(point, "outdated")).toBe(true);
    expect(point.parts.find((p) => p.key === "practice")!.state).toBe("outdated");
  });

  it("shows something hidden, and where reports are", () => {
    const [first] = approveAll(seeds).filter((i) => i.kind === "question");
    const items = approveAll(seeds).map((i) => (i._id === first._id ? hideItem(i, reviewer, { reason: "wrong" }, at(1)) : i));
    const points = cover(items, { reports: new Map([["section/2.1/quantities", 2]]) });
    expect(points.flatMap((p) => p.parts).some((p) => p.state === "hidden")).toBe(true);
    expect(points[0].reports).toBe(2);
    expect(points.filter((p) => inFilter(p, "reported")).length).toBeGreaterThan(0);
  });
});

it("adds up reviewing time, and shares it between points that are ready", () => {
  const items = approveAll(seeds);
  expect(reviewTime(items, "2.1", 4)).toEqual({ minutes: seeds.length, perPoint: seeds.length / 4 });
  expect(reviewTime(items, "2.1", 0).perPoint).toBeNull();
});
