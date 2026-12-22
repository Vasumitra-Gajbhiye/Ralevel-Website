// The staff pages need a signed-in reviewer, so these render the same
// components with the real coverage of the 2.1 first drafts and read the words.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: unknown }) => createElement("a", { href, ...rest }, children as never) }));

import { coverageTotals, pointCoverage } from "@/lib/course/content/coverage";
import { seedItems } from "@/lib/course/content/seeds";
import type { Item } from "@/lib/course/content/types";
import { addNote, approve, submit, type Actor } from "@/lib/course/content/workflow";
import { firstDrafts } from "@/lib/course/content/__tests__/helpers";
import { questionBanks } from "@/lib/course/questions";
import { findEntry } from "@/lib/course/registry";
import CoveragePoints from "../CoveragePoints";
import WhoChecked from "../WhoChecked";

const KEY = "cambridge/physics/9702/2025-2027" as const;
const ann: Actor = { userId: "ann", name: "Ann", canReview: true, origin: "person" };
const carl: Actor = { userId: "carl", name: "Carl", canReview: true, origin: "person" };
const at = (m: number) => new Date(Date.UTC(2026, 11, 22, 10, m));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const seeds = seedItems(KEY);
const approve1 = (items: readonly Item[]) => items.map((i) => approve(i, ann, { revision: i.revisions.at(-1)!.revision }, at(0)));
const approved = approve1(seeds);
const cover = (items: readonly Item[], bank = questionBanks(KEY)[0]) => pointCoverage(findEntry(KEY)!, bank, items, "2.1");
const list = (items: readonly Item[], bank = questionBanks(KEY)[0]) => text(renderToStaticMarkup(createElement(CoveragePoints, { points: cover(items, bank), topicId: "2.1" })));
/** What the Phase 7 audit read, before revision 2. */
const first = firstDrafts(KEY);

describe("the coverage list", () => {
  it("calls the first drafts written or not all written, never reviewed or ready", () => {
    const html = list(first.items, first.bank);
    expect(html).not.toContain("Ready for a pilot");
    expect(html).not.toContain("Checked by someone else, not ready for a pilot");
    expect(html).not.toContain("Approved, not yet checked by someone else");
    expect(html.match(/Written, not approved/g)).toHaveLength(6);
    expect(html.match(/Not all written/g)).toHaveLength(3);
    expect(coverageTotals(cover(first.items, first.bank))).toEqual({ total: 9, written: 6, approved: 0, reviewed: 0, pilotReady: 0 });
  });

  it("calls revision 2 written, and still never reviewed or ready", () => {
    const html = list(seeds);
    expect(html).not.toContain("Ready for a pilot");
    expect(html).not.toContain("Checked by someone else, not ready for a pilot");
    expect(html).not.toContain("Approved, not yet checked by someone else");
    expect(html.match(/Written, not approved/g)).toHaveLength(9);
    expect(html).toContain("Task to write first");
    expect(coverageTotals(cover(seeds))).toEqual({ total: 9, written: 9, approved: 0, reviewed: 0, pilotReady: 0 });
  });

  it("names the statement counted for a point, and says what is counted twice and what to do", () => {
    const html = list(approve1(first.items), first.bank);
    expect(html).toContain("Quick revision statement");
    expect(html).toContain("Counted: “Area below the time axis is negative displacement");
    expect(html).toContain("p21-drone looks like p21-robot.");
    expect(html).toContain("have a reviewer who wrote neither record why they differ");
    expect(html).toContain("Already counted for 2.1.3.");
    expect(html.match(/Ready for a pilot/g)).toHaveLength(4);
    // Revision 2 leaves only the shared example.
    const now = list(approved);
    expect(now).not.toContain("looks like");
    expect(now).toContain("Already counted for 2.1.3.");
    expect(now.match(/Ready for a pilot/g)).toHaveLength(8);
  });

  it("lists what stands between reviewed and a pilot", () => {
    const own = approved.map((i) => (i.ref === "p21-cyclist" ? approve(submit(i, ann, { body: { ...i.revisions.at(-1)!.body, hint: "Which way is positive?" }, note: "hint" }, at(1)), ann, { revision: 3 }, at(2)) : i));
    const html = list(own);
    // One account wrote and approved it, so the list never calls that point reviewed (audit A04).
    expect(html).toContain("Approved, not yet checked by someone else");
    expect(html).not.toContain("Checked by someone else, not ready for a pilot");
    expect(html).toContain("Before a pilot");
    expect(html).toContain("Approved only by whoever wrote it: p21-cyclist.");
  });
});

describe("who has checked a version", () => {
  const cyclist = approved.find((i) => i.ref === "p21-cyclist")!;
  const own = approve(submit(cyclist, ann, { body: { ...cyclist.revisions.at(-1)!.body, hint: "Which way is positive?" }, note: "hint" }, at(1)), ann, { revision: 3 }, at(2));
  const panel = (item: Item, revision: number) => text(renderToStaticMarkup(createElement(WhoChecked, { item, revision })));

  it("names a reviewer who didn't write it", () => {
    expect(panel(cyclist, 2)).toContain("Checked by Ann, who didn’t write it.");
  });

  it("warns when only the writer has approved it, until someone else checks", () => {
    expect(panel(own, 3)).toContain("Only the person who wrote it has approved it.");
    const checked = addNote(own, carl, { revision: 3, kind: "independent" }, at(3));
    expect(panel(checked, 3)).toContain("Checked by Carl, who didn’t write it.");
    expect(panel(checked, 3)).not.toContain("Only the person who wrote it");
  });

  it("shows a reviewer's reason, and never claims a qualification", () => {
    const noted = addNote(cyclist, carl, { revision: 2, kind: "distinct", about: "p21-lift", aboutRevision: 2, note: "The lift asks for a velocity from a displacement that is negative." }, at(3));
    const html = panel(noted, 2);
    expect(html).toContain("Carl, on why it differs from p21-lift: The lift asks for a velocity");
    expect(html).toContain("It can’t show that either is a Physics teacher.");
  });
});
