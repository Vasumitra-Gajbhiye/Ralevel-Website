import "server-only";

// The only way a student page or route gets lessons and questions. It reads
// the state of each plan, section and question, so something hidden is gone at
// once on every server, and keeps only the text, which never changes for a
// given revision. Neither read grows with edits that students can't meet.

import connectDB from "@/lib/mongodb";
import CourseItem from "@/models/courseItem";
import { cache } from "react";
import { pilotEntry } from "../pilot";
import { questionBanks } from "../questions";
import type { CourseEntry } from "../registry";
import { createBodyCache } from "./body-cache";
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
    { $match: { course, kind: { $ne: "figure" } } },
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

async function load(entry: CourseEntry): Promise<LiveCourse> {
  const course = entry.edition.key;
  const drafts = draftsAllowed(entry);
  await connectDB();
  const stored = await readStates(course);
  const known = new Set(stored.map((item) => item._id));
  // Picture requests check approval separately. Don't draw the candidates
  // here or fill the course text cache with SVGs and private figure briefs.
  const seeds = seedItems(course, { includeFigures: false }).filter((item) => !known.has(item._id));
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

/** The course with what students may use now. Read once for each request. */
export const liveCourse: (entry: CourseEntry) => Promise<LiveCourse> = cache(load);
