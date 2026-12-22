import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { questionBanks } from "../../questions";
import { checkRefs } from "../../questions/placed";
import { findEntry } from "../../registry";
import { coverageTotals, inFilter, pointCoverage, quickStatement, reviewTime } from "../coverage";
import { seedItems } from "../seeds";
import type { Item, SectionBody } from "../types";
import { addNote, approve, hideItem, saveDraft, submit, type Actor } from "../workflow";
import { at, reviewer, writer } from "./helpers";

const KEY = "cambridge/physics/9702/2025-2027" as const;
const entry = findEntry(KEY)!;
const bank = questionBanks(KEY)[0];
const cover = (items: readonly Item[], more = {}) => pointCoverage(entry, bank, items, "2.1", more);
const approveAll = (items: readonly Item[], when = at(0)) => items.map((i) => approve(i, reviewer, { revision: i.revisions.at(-1)!.revision, seconds: 60 }, when));
const seeds = seedItems(KEY);

describe("pointCoverage", () => {
  it("calls nothing reviewed before a person has approved it", () => {
    const points = cover(seeds);
    expect(points).toHaveLength(9);
    expect(points.every((p) => !p.reviewed && !p.pilotReady && p.parts.every((part) => part.state !== "ready"))).toBe(true);
    expect(points.every((p) => p.level === "written" || p.level === "missing")).toBe(true);
  });

  it("is reviewed only when every part is approved, with two different practice questions", () => {
    const points = cover(approveAll(seeds));
    for (const point of points) {
      const practice = point.parts.find((p) => p.key === "practice")!;
      expect(practice.need).toBe(2);
      expect(point.reviewed).toBe(point.parts.filter((p) => p.key !== "cards").every((p) => p.state === "ready"));
      if (practice.written < 2) expect(point.reviewed).toBe(false);
    }
    expect(points.some((p) => p.reviewed)).toBe(true);
  });

  // What the first drafts really lack, found by these checks and not by reading.
  it("finds three gaps in the first drafts of 2.1, and nothing else", () => {
    const gaps = Object.fromEntries(
      cover(approveAll(seeds)).flatMap((p) => {
        const short = p.parts.filter((part) => part.key !== "cards" && part.state !== "ready").map((part) => `${part.key}: ${part.state}`);
        return short.length ? [[p.id, short]] : [];
      }),
    );
    expect(gaps).toEqual({
      // No quick revision statement says how to draw a motion as a graph.
      "2.1.2": ["quick: missing"],
      // The question kept back is the lesson's own question with the graph turned over.
      "2.1.3": ["later: repeated"],
      // One worked example is named for two points.
      "2.1.5": ["example: repeated"],
    });
    const totals = coverageTotals(cover(approveAll(seeds)));
    expect(totals).toEqual({ total: 9, written: 8, reviewed: 6, pilotReady: 6 });
  });

  it("counts a lesson question only for the point it is about", () => {
    const [robot] = bank.checks["motion-graphs"].filter((c) => c.question === "p21-tangent-cyclist");
    const without = { ...bank, checks: { ...bank.checks, "motion-graphs": bank.checks["motion-graphs"].filter((c) => c !== robot) } };
    const points = pointCoverage(entry, without, approveAll(seeds), "2.1");
    expect(points.find((p) => p.id === "2.1.4")).toMatchObject({ reviewed: false, written: false });
    expect(points.find((p) => p.id === "2.1.1")!.reviewed).toBe(true);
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
    expect(point.reviewed).toBe(false);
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

// Phase 7.5.3, audit finding A10. Each of these used to leave a point looking finished.
describe("what stops a point being ready for a pilot", () => {
  const carl: Actor = { userId: "carl", name: "Carl", canReview: true, origin: "person" };
  const approved = approveAll(seeds);
  const point = (items: readonly Item[], id: string, more = {}) => cover(items, more).find((p) => p.id === id)!;
  const part = (items: readonly Item[], id: string, key: string) => point(items, id).parts.find((p) => p.key === key)!;
  const change = (items: readonly Item[], ref: string, run: (item: Item) => Item) => items.map((i) => (i.ref === ref ? run(i) : i));
  const body = (item: Item) => item.revisions.at(-1)!.body;
  const reason = "A student who has done one still has to work out which area is negative.";

  it("a quick statement that is missing", () => {
    expect(part(approved, "2.1.2", "quick")).toMatchObject({ state: "missing", have: 0 });
    expect(point(approved, "2.1.2")).toMatchObject({ written: false, reviewed: false, pilotReady: false, level: "missing" });
    expect(point(approved, "2.1.2").blockers).toContain("Quick revision statement: missing");
    // Each other point names the one statement counted for it, word for word.
    expect(part(approved, "2.1.3", "quick").text).toContain("Area below the time axis is negative displacement");
    expect(part(approved, "2.1.8", "quick").text).toContain("Measuring");
  });

  it("a quick statement that was reworded away", () => {
    const items = change(approved, "free-fall", (item) => {
      const next = body(item) as SectionBody;
      const quick = { ...next.quick, points: next.quick.points.filter((p) => !p.includes("Measuring")) };
      const sent = submit(item, writer, { body: { ...next, quick }, note: "shorter" }, at(2));
      return approve(sent, reviewer, { revision: 2 }, at(3));
    });
    expect(part(items, "2.1.8", "quick").state).toBe("missing");
    expect(point(items, "2.1.8").pilotReady).toBe(false);
  });

  it("finds a statement by its words, wherever it sits in the list", () => {
    const points = ["**Distance** is path length.", "**Velocity–time:** gradient is acceleration. Area is displacement."];
    expect(quickStatement(points, ["velocity–time", "gradient is acceleration"])).toBe(1);
    expect(quickStatement([...points].reverse(), ["velocity–time", "gradient is acceleration"])).toBe(0);
    expect(quickStatement(points, ["sketch"])).toBe(-1);
    expect(quickStatement(points, undefined)).toBe(-1);
  });

  it("a kept-back question that is another one in different clothes", () => {
    const later = part(approved, "2.1.3", "later");
    expect(later).toMatchObject({ state: "repeated", have: 0, written: 1 });
    expect(later.items).toMatchObject([{ ref: "p21-drone", repeats: { of: "p21-robot" } }]);
    expect(later.why).toMatch(/p21-drone looks like p21-robot.*mirrored/);
    expect(point(approved, "2.1.3")).toMatchObject({ written: true, reviewed: false, level: "written" });
  });

  it("two practice questions that are one question with new numbers", () => {
    const copyOf = (item: Item, ref: string): Item => ({ ...item, _id: item._id.replace(item.ref, ref), ref });
    const swimmerLike = approved.filter((i) => i.kind === "question" && (body(i) as { points: readonly string[] }).points[0] === "2.1.1");
    const keep = new Set(["p21-cyclist"]);
    const original = swimmerLike.find((i) => i.ref === "p21-cyclist")!;
    const reskin = copyOf(
      { ...original, revisions: original.revisions.map((r) => ({ ...r, body: { ...r.body, prompt: (r.body as { prompt: string }).prompt.replace("cyclist", "runner").replace(/600/g, "900").replace(/200/g, "300") } })) },
      "p21-runner",
    );
    const checks = new Set(bank.checks.quantities.map((c) => c.question));
    const reserve = new Set(Object.values(bank.reserves));
    // Only the cyclist and its copy are left as practice for 2.1.1.
    const items = [...approved.filter((i) => !swimmerLike.includes(i) || keep.has(i.ref) || checks.has(i.ref) || reserve.has(i.ref)), reskin];
    const practice = part(items, "2.1.1", "practice");
    expect(practice).toMatchObject({ state: "repeated", have: 1, need: 2, written: 2 });
    expect(practice.items.find((i) => i.ref === "p21-runner")?.repeats).toMatchObject({ of: "p21-cyclist" });
    expect(point(items, "2.1.1").reviewed).toBe(false);
  });

  it("counts a look-alike again once a reviewer who wrote neither says why, and only while both stay as they were", () => {
    const noted = change(approved, "p21-drone", (item) => addNote(item, carl, { revision: 2, kind: "distinct", about: "p21-robot", aboutRevision: 1, note: reason }, at(4)));
    expect(part(noted, "2.1.3", "later")).toMatchObject({ state: "ready", have: 1 });
    expect(point(noted, "2.1.3")).toMatchObject({ reviewed: true, pilotReady: true });

    // A stale note: the question it was about has changed since.
    const robotEdited = change(noted, "p21-robot", (item) => approve(submit(item, writer, { body: { ...body(item), hint: "Look at the sign of each area." }, note: "hint" }, at(5)), reviewer, { revision: 2 }, at(6)));
    expect(part(robotEdited, "2.1.3", "later").state).toBe("repeated");

    // And the same when the noted question itself changes.
    const droneEdited = change(noted, "p21-drone", (item) => approve(submit(item, writer, { body: { ...body(item), hint: "Which area is below the axis?" }, note: "hint" }, at(5)), reviewer, { revision: 3 }, at(6)));
    expect(part(droneEdited, "2.1.3", "later").state).toBe("repeated");
    expect(droneEdited.find((i) => i.ref === "p21-drone")!.notes).toHaveLength(1);
  });

  it("one worked example named for two points", () => {
    expect(part(approved, "2.1.3", "example")).toMatchObject({ state: "ready", block: "starting-backwards" });
    const second = part(approved, "2.1.5", "example");
    expect(second).toMatchObject({ state: "repeated", have: 0, name: "starting-backwards" });
    expect(second.why).toContain("Already counted for 2.1.3");
    const excused = change(approved, "motion-graphs", (item) =>
      addNote(item, carl, { revision: 1, kind: "shared", about: "starting-backwards", note: "Its first step finds the gradient and its third finds each area." }, at(4)),
    );
    expect(part(excused, "2.1.5", "example").state).toBe("ready");
    expect(point(excused, "2.1.5").pilotReady).toBe(true);
  });

  it("an approval by whoever wrote it", () => {
    const ann = reviewer;
    // Ann rewrites a question and approves her own version.
    const own = change(approved, "p21-cyclist", (item) => approve(submit(item, ann, { body: { ...body(item), hint: "Which way is positive?" }, note: "hint" }, at(2)), ann, { revision: 3 }, at(3)));
    const one = point(own, "2.1.1");
    expect(one).toMatchObject({ reviewed: true, pilotReady: false, level: "reviewed" });
    expect(one.blockers).toEqual(["Approved only by whoever wrote it: p21-cyclist. Someone else has to check each one."]);
    expect(inFilter(one, "unready")).toBe(true);
    // A second reviewer checks that exact version.
    const checked = change(own, "p21-cyclist", (item) => addNote(item, carl, { revision: 3, kind: "independent" }, at(4)));
    expect(point(checked, "2.1.1")).toMatchObject({ pilotReady: true, level: "pilot", blockers: [] });
    // A check of an older version never carries over.
    const again = change(checked, "p21-cyclist", (item) => approve(submit(item, ann, { body: { ...body(item), hint: "East is positive." }, note: "hint" }, at(5)), ann, { revision: 4 }, at(6)));
    expect(point(again, "2.1.1")).toMatchObject({ reviewed: true, pilotReady: false });
  });

  it("an edit that is being written, or waiting for a decision", () => {
    const drafting = change(approved, "p21-cyclist", (item) => saveDraft(item, writer, { body: body(item) }, at(2)));
    expect(point(drafting, "2.1.1")).toMatchObject({ reviewed: true, pilotReady: false });
    expect(point(drafting, "2.1.1").blockers[0]).toContain("p21-cyclist");
    const waiting = change(approved, "quantities", (item) => submit(item, writer, { body: { ...body(item), opening: "Another?" }, note: "x" }, at(2)));
    expect(point(waiting, "2.1.1").pilotReady).toBe(false);
  });

  it("a hidden question", () => {
    const hidden = change(approved, "p21-lift", (item) => hideItem(item, reviewer, { reason: "wrong sign" }, at(2)));
    expect(part(hidden, "2.1.1", "later").state).toBe("hidden");
    expect(point(hidden, "2.1.1")).toMatchObject({ reviewed: false, pilotReady: false });
    expect(point(hidden, "2.1.1").blockers).toContain("Question kept for a later day: hidden from students");
  });

  it("an open report from a student", () => {
    const reported = point(approved, "2.1.1", { reports: new Map([["question/2.1/p21-cyclist", 1]]) });
    expect(reported).toMatchObject({ reviewed: true, pilotReady: false });
    expect(reported.blockers).toEqual(["1 open report from students."]);
  });

  it("never counts a question for a second point it only touches on", () => {
    // p21-robot lists 2.1.3 then 2.1.2. It counts for 2.1.3 only.
    const refs = (id: string) => point(approved, id).parts.flatMap((p) => p.items.map((i) => i.ref));
    expect(refs("2.1.3")).toContain("p21-robot");
    expect(refs("2.1.2")).not.toContain("p21-robot");
  });
});

it("adds up reviewing time, and shares it between points that are ready", () => {
  const items = approveAll(seeds);
  expect(reviewTime(items, "2.1", 4)).toEqual({ minutes: seeds.length, perPoint: seeds.length / 4 });
  expect(reviewTime(items, "2.1", 0).perPoint).toBeNull();
});
