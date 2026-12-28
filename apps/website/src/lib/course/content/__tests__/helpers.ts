// Shared by the content tests. Not a test file.
import { vi } from "vitest";
import type { CourseKey } from "../../ids";
import { questionBanks } from "../../questions";
import { findEntry } from "../../registry";
import { buildLive, type ItemState, type LiveCourse } from "../build";
import { seedItems } from "../seeds";
import type { Actor } from "../workflow";
import type { Item, Person, QuestionBody } from "../types";

/** The course as students get it with nothing reviewed yet: our first drafts only. Needs no database. */
export function seedCourse(key: CourseKey, { drafts = true } = {}): LiveCourse {
  const items = seedItems(key);
  const body = (item: ItemState, revision: number) => items.find((i) => i._id === item._id)!.revisions.find((r) => r.revision === revision)!.body;
  return buildLive(findEntry(key)!, questionBanks(key), items, body, { drafts });
}

/** Makes both ways of reading the course return the seed course, for tests that have no database. Call inside vi.mock's factory. */
export async function mockLive(key: CourseKey) {
  const { seedCourse: make } = await vi.importActual<typeof import("./helpers")>("./helpers");
  return { liveCourse: async () => make(key), freshCourse: async () => make(key), draftsAllowed: () => true };
}

/**
 * The first drafts of 2.1 as the Phase 7 audit read them: revision 1 of every
 * lesson section, and the drone kept back for 2.1.3. Revision 2, and the
 * question that replaced the drone there, were written because of what the
 * coverage checks found in these.
 */
export function firstDrafts(key: CourseKey) {
  const bank = questionBanks(key)[0];
  const items: Item[] = seedItems(key)
    .filter((i) => i.ref !== "p21-shuttle")
    .map((i) => (i.kind === "section" && i.revisions.length > 1 ? { ...i, revisions: i.revisions.slice(0, 1), review: { revision: 1, status: "waiting" as const } } : i));
  return { items, bank: { ...bank, reserves: { ...bank.reserves, "signed-area": "p21-drone" } } };
}

export const ann: Person = { userId: "ann", name: "Ann" };
export const ben: Person = { userId: "ben", name: "Ben" };
export const reviewer: Actor = { ...ann, canReview: true, origin: "person" };
export const writer: Actor = { ...ben, canReview: false, origin: "person" };
export const robot: Actor = { userId: "ai", name: "AI", canReview: true, origin: "ai" };

export const T0 = new Date("2026-12-21T10:00:00Z");
export const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

export const blankItem = (over: Partial<Item> = {}): Item => ({
  _id: "c:question:q1",
  course: "c",
  topicId: "2.1",
  kind: "question",
  ref: "q1",
  version: 0,
  revisions: [],
  review: null,
  approvals: [],
  draft: null,
  hidden: [],
  history: [],
  ...over,
});

export const body = (prompt = "Find v."): QuestionBody =>
  ({ prompt, format: "number", answer: { value: 5, unit: "m/s" }, sum: "10/2" }) as unknown as QuestionBody;
