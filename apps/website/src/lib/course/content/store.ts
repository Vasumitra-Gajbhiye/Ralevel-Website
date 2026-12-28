import "server-only";

// Reads and saves items for staff. Callers check access first. A change is
// worked out by `workflow` and saved in one write that only succeeds if nobody
// else changed the item meanwhile.

import { expireDataTags } from "@/lib/data-cache";
import { courseTag } from "../cache";
import connectDB from "@/lib/mongodb";
import CourseItem from "@/models/courseItem";
import type { CourseKey } from "../ids";
import { questionBanks } from "../questions";
import type { CourseEntry } from "../registry";
import { withPlans } from "./build";
import { ContentError } from "./errors";
import { itemId, newItem, seedItems } from "./seeds";
import type { TopicPlan } from "./plan";
import { revisionOf, hiddenUpTo, liveRevision, type Item, type ActiveItemKind } from "./types";

const stale = () =>
  new ContentError(409, "Someone else changed this while you had it open. Reload to see the latest.", "stale");

export function approvedPlan(item: Item | null | undefined): TopicPlan | undefined {
  if (!item || item.kind !== "plan") return;
  const revision = liveRevision(item);
  if (revision && revision > hiddenUpTo(item)) return revisionOf(item, revision)?.body as TopicPlan;
}

export async function listItems(course: CourseKey): Promise<Item[]> {
  await connectDB();
  const stored = await CourseItem.find({ course }).lean<Item[]>();
  const byId = new Map(stored.map((item) => [item._id, item]));
  const seeds = seedItems(course).map((seed) => {
    const item = byId.get(seed._id) ?? seed;
    byId.delete(seed._id);
    return item;
  });
  const items = [...seeds, ...byId.values()];
  const ids = new Set(items.map((i) => i._id));
  for (const item of stored) {
    for (const section of approvedPlan(item)?.sections ?? []) {
      const blank = newItem(course, "section", section.id, item.topicId);
      if (!ids.has(blank._id)) {
        ids.add(blank._id);
        items.push(blank);
      }
    }
  }
  return items;
}

/** Staff read the same approved outline while working with drafts of its content. */
export function plannedCourse(entry: CourseEntry, items: readonly Item[]) {
  const plans = items.filter((i) => i.kind === "plan");
  return withPlans(entry, questionBanks(entry.edition.key), plans, (item, n) =>
    plans.find((i) => i._id === item._id)!.revisions.find((r) => r.revision === n)!.body);
}

export type ItemRef = { course: CourseKey; kind: ActiveItemKind; topicId: string; ref: string };

export async function getItem({ course, kind, topicId, ref }: ItemRef): Promise<Item | null> {
  await connectDB();
  const id = itemId(course, kind, ref, topicId);
  const stored = await CourseItem.findById(id).lean<Item | null>();
  const found = stored ?? seedItems(course).find((item) => item._id === id);
  if (found) return found;
  if (kind === "section") {
    const plan = approvedPlan(await getItem({ course, kind: "plan", topicId, ref: topicId }));
    if (plan?.sections.some((s) => s.id === ref)) return newItem(course, kind, ref, topicId);
  }
  return null;
}

/**
 * Applies one change. `version` is the one the person was looking at.
 * `create` lets an item that doesn't exist yet be written.
 */
export async function changeItem(
  target: ItemRef,
  version: number,
  change: (item: Item) => Item,
  { create = false }: { create?: boolean } = {},
): Promise<Item> {
  if (target.kind === "plan" && target.ref !== target.topicId) throw new ContentError(422, "Use the topic ID for its plan.");
  const item = (await getItem(target)) ?? (create ? newItem(target.course, target.kind, target.ref, target.topicId) : null);
  if (!item) throw new ContentError(404, "That item doesn’t exist.");
  // Question and figure refs are shared by the whole course, so one can't be changed under another topic's rules.
  if (item.topicId !== target.topicId) throw new ContentError(409, `That item belongs to ${item.topicId}.`);
  if (item.version !== version) throw stale();
  const next = change(item);
  if (next.version <= item.version) throw new Error("A change must raise the version");

  if (item.version === 0) {
    try {
      await CourseItem.create(next);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw stale();
      throw error;
    }
  } else if (!next.revisions.length && !next.draft) {
    // A new item abandoned before anyone reviewed it.
    const { deletedCount } = await CourseItem.deleteOne({ _id: item._id, version: item.version });
    if (!deletedCount) throw stale();
  } else {
    const { matchedCount } = await CourseItem.replaceOne({ _id: item._id, version: item.version }, next);
    if (!matchedCount) throw stale();
  }

  if (liveRevision(next) !== liveRevision(item) || hiddenUpTo(next) !== hiddenUpTo(item)) {
    // Everything students see was built from these: lessons, course pages, search and counts. Marking is read fresh.
    expireDataTags(courseTag(target.course));
  }
  return next;
}
