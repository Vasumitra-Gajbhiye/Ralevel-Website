import "server-only";

// The only way a student page or route gets lessons and questions. It reads
// the state of every item on each request, so something hidden is gone at
// once on every server, and keeps only the text, which never changes for a
// given revision.

import connectDB from "@/lib/mongodb";
import CourseItem from "@/models/courseItem";
import { cache } from "react";
import { pilotEntry } from "../pilot";
import { questionBanks } from "../questions";
import type { CourseEntry } from "../registry";
import { buildLive, servedRevisions, type ItemState, type LiveCourse } from "./build";
import { seedItems } from "./seeds";
import type { Body, Item, Revision } from "./types";

export type { LiveCourse } from "./build";

const STATE = {
  topicId: 1,
  kind: 1,
  ref: 1,
  approvals: 1,
  hidden: 1,
  "revisions.revision": 1,
  "revisions.at": 1,
  "revisions.origin": 1,
};

const MAX_KEPT = 2000;
const kept = new Map<string, Body>();
const keyOf = (id: string, { revision, at }: Pick<Revision, "revision" | "at">) => `${id}@${revision}@${at.getTime()}`;

/** Our unreviewed first drafts are only for the local pilot, whatever else is switched on. */
export const draftsAllowed = (entry: CourseEntry) => process.env.NODE_ENV !== "production" && pilotEntry(entry.edition) !== null;

async function load(entry: CourseEntry): Promise<LiveCourse> {
  const course = entry.edition.key;
  const drafts = draftsAllowed(entry);
  await connectDB();
  const stored = await CourseItem.find({ course }, STATE).lean<ItemState[]>();
  const known = new Set(stored.map((item) => item._id));
  const seeds = seedItems(course).filter((item) => !known.has(item._id));

  const missing = stored.filter((item) => {
    const served = servedRevisions(item, drafts);
    return item.revisions.some((r) => served.includes(r.revision) && !kept.has(keyOf(item._id, r)));
  });
  if (missing.length) {
    if (kept.size > MAX_KEPT) kept.clear();
    const rows = await CourseItem.find({ _id: { $in: stored.map((i) => i._id) } }, { revisions: 1 }).lean<Pick<Item, "_id" | "revisions">[]>();
    for (const row of rows) for (const r of row.revisions) kept.set(keyOf(row._id, r), r.body);
  }
  const own = new Map(seeds.map((item) => [item._id, item.revisions]));
  const body = (item: ItemState, revision: number) =>
    own.get(item._id)?.find((r) => r.revision === revision)?.body ??
    kept.get(keyOf(item._id, item.revisions.find((r) => r.revision === revision)!))!;
  return buildLive(entry, questionBanks(course), [...seeds, ...stored], body, { drafts });
}

/** The course with what students may use now. Read once for each request. */
export const liveCourse: (entry: CourseEntry) => Promise<LiveCourse> = cache(load);
