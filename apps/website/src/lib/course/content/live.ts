import "server-only";

// The only way a student page or route gets lessons and questions. The state
// of every item is remembered for up to five minutes and dropped as soon as
// staff approve or hide something on this server (see ../cache). The text is
// kept for longer, because it never changes for a given revision. Neither read
// grows with edits that students can't meet.
//
// `liveCourse` is what student pages use. `freshCourse` always reads the
// database, for staff, and for marking, where a question withdrawn a moment
// ago by another process must already be out.

import { cachedQuery } from "@/lib/data-cache";
import connectDB from "@/lib/mongodb";
import CourseItem from "@/models/courseItem";
import { cache } from "react";
import { courseTags, REVIEWED_REVALIDATE } from "../cache";
import { pilotEntry } from "../pilot";
import { questionBanks } from "../questions";
import type { CourseEntry } from "../registry";
import { createBodyCache, MissingText } from "./body-cache";
import { buildLive, servedRevisions, type ItemState, type LiveCourse } from "./build";
import { seedItems } from "./seeds";
import type { Body, Revision } from "./types";

export type { LiveCourse } from "./build";

/**
 * What decides which revisions students get, without any text: for each item
 * its approvals, what was hidden, and only the revisions a student could meet
 * (ours from the code, and any that were approved). Edits that were never
 * approved are left in the database, so this read does not grow with them.
 * Exported to be measured.
 */
export function readStates(course: string): Promise<ItemState[]> {
  return CourseItem.aggregate<ItemState>([
    { $match: { course } },
    {
      $project: {
        topicId: 1,
        kind: 1,
        ref: 1,
        approvals: 1,
        hidden: 1,
        revisions: {
          $map: {
            input: {
              $filter: {
                input: "$revisions",
                as: "r",
                cond: { $or: [{ $eq: ["$$r.origin", "code"] }, { $in: ["$$r.revision", { $ifNull: ["$approvals.revision", []] }] }] },
              },
            },
            as: "r",
            in: { revision: "$$r.revision", at: "$$r.at", origin: "$$r.origin" },
          },
        },
      },
    },
  ]);
}

/** The same, remembered between visits. A remembered copy is JSON, so its dates are made again. */
async function keptStates(course: CourseEntry["edition"]["key"]): Promise<ItemState[]> {
  const rows = await cachedQuery(
    ["course", "states", course],
    async () => {
      await connectDB();
      return readStates(course);
    },
    { revalidate: REVIEWED_REVALIDATE, tags: courseTags(course) },
  );
  const dated = <T extends { at: Date }>(list: readonly T[]) => list.map((x) => ({ ...x, at: new Date(x.at) }));
  return rows.map((row) => ({ ...row, approvals: dated(row.approvals), hidden: dated(row.hidden), revisions: dated(row.revisions) }));
}

const MAX_KEPT = 2000;
const kept = createBodyCache<Body>(MAX_KEPT);
const keyOf = (id: string, { revision, at }: Pick<Revision, "revision" | "at">) => `${id}@${revision}@${at.getTime()}`;

/** Our unreviewed first drafts are only for the local pilot, whatever else is switched on. */
export const draftsAllowed = (entry: CourseEntry) => process.env.NODE_ENV !== "production" && pilotEntry(entry.edition) !== null;

/** One revision of one item whose text is wanted. */
export type Wanted = { id: string; revision: number };
type BodyRow = { _id: string; revisions: Pick<Revision, "revision" | "at" | "body">[] };

/**
 * The text of exactly these revisions, and nothing else of the items they
 * belong to. An item with a long history costs what its served revisions
 * weigh, however many edits lie behind them. Exported to be measured.
 */
export async function readBodies(wanted: readonly Wanted[]): Promise<BodyRow[]> {
  if (!wanted.length) return [];
  const pairs = wanted.map(({ id, revision }) => `${id}@${revision}`);
  return CourseItem.aggregate<BodyRow>([
    { $match: { _id: { $in: [...new Set(wanted.map((w) => w.id))] } } },
    {
      $project: {
        revisions: {
          $map: {
            input: {
              $filter: {
                input: "$revisions",
                as: "r",
                cond: { $in: [{ $concat: ["$_id", "@", { $toString: "$$r.revision" }] }, pairs] },
              },
            },
            as: "r",
            in: { revision: "$$r.revision", at: "$$r.at", body: "$$r.body" },
          },
        },
      },
    },
  ]);
}

/** What reading courses has cost this server since it started. Counted, never used to decide anything. */
const cost = { loads: 0, states: 0, fetches: 0, items: 0, revisions: 0 };
export const readCost = () => ({ ...cost, kept: kept.size() });

async function load(entry: CourseEntry, stored: ItemState[]): Promise<LiveCourse> {
  const course = entry.edition.key;
  const drafts = draftsAllowed(entry);
  const known = new Set(stored.map((item) => item._id));
  const seeds = seedItems(course).filter((item) => !known.has(item._id));
  cost.loads++;
  cost.states += stored.length;

  // Only the revisions students can meet, and of those only the ones not already held.
  const served = stored.flatMap((item) => {
    const numbers = servedRevisions(item, drafts);
    return item.revisions.filter((r) => numbers.includes(r.revision)).map((r) => ({ item, r }));
  });
  // This request's own copy of the text, taken before waiting for anything. See body-cache.
  const text = await kept.collect(
    served.map(({ item, r }) => ({ key: keyOf(item._id, r), id: item._id, revision: r.revision })),
    async (missing) => {
      await connectDB();
      const rows = await readBodies(missing.map(({ id, revision }) => ({ id, revision })));
      cost.fetches++;
      cost.items += rows.length;
      cost.revisions += rows.reduce((sum, row) => sum + row.revisions.length, 0);
      return rows.flatMap((row) => row.revisions.map((r) => ({ key: keyOf(row._id, r), body: r.body })));
    },
  );
  const own = new Map(seeds.map((item) => [item._id, item.revisions]));
  const body = (item: ItemState, revision: number) => {
    const mine = own.get(item._id)?.find((r) => r.revision === revision)?.body;
    if (mine) return mine;
    const stored = item.revisions.find((r) => r.revision === revision);
    const found = stored && text.get(keyOf(item._id, stored));
    // Only revisions students can meet were read. Anything else is a fault to hear about, not text to guess.
    if (!found) throw new Error(`No text was read for ${item._id} revision ${revision}.`);
    return found;
  };
  return buildLive(entry, questionBanks(course), [...seeds, ...stored], body, { drafts });
}

/** The course with what students may use, up to five minutes old. Put together once for each request. */
export const liveCourse: (entry: CourseEntry) => Promise<LiveCourse> = cache(async (entry) => {
  try {
    return await load(entry, await keptStates(entry.edition.key));
  } catch (error) {
    // The remembered list names text that has since been replaced, or came from another database. Trying
    // again would find the same list, so read what is there now.
    if (error instanceof MissingText) return freshCourse(entry);
    throw error;
  }
});

/** The course as the database has it now. */
export const freshCourse: (entry: CourseEntry) => Promise<LiveCourse> = cache(async (entry) => {
  await connectDB();
  return load(entry, await readStates(entry.edition.key));
});
