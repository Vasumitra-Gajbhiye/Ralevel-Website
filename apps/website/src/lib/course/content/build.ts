// Turns reviewed items into what students' pages and marking read. Pure.

import type { LessonRevision, LessonRevisionSection } from "../lessons/types";
import type { Question, QuestionBank } from "../questions/types";
import type { CourseEntry } from "../registry";
import type { TopicPlan } from "./plan";
import type { Review } from "../types";
import {
  hiddenUpTo,
  type Approval,
  type Body,
  type Item,
  type QuestionBody,
  type Revision,
  type SectionBody,
} from "./types";

/** A course with the content students may use now. Made only by `liveCourse`. */
export type LiveCourse = CourseEntry & {
  banks: readonly QuestionBank[];
  lessons: readonly LessonRevision[];
};

/** What decides which revisions students get, without any text. */
export type ItemState = Pick<Item, "_id" | "topicId" | "kind" | "ref" | "approvals" | "hidden"> & {
  revisions: Pick<Revision, "revision" | "at" | "origin">[];
};

/**
 * The revisions students may meet: every approved one, so a set that started
 * with an older one still works, and our first draft while `drafts` is on.
 * Edits and AI drafts are never here until a person approves them.
 */
export function servedRevisions(item: ItemState, drafts: boolean): number[] {
  const approved = item.approvals.map((a) => a.revision);
  if (item.kind === "plan") return approved.slice(-1).filter((n) => n > hiddenUpTo(item));
  const first = drafts && item.kind !== "figure" ? item.revisions.filter((r) => r.origin === "code").map((r) => r.revision) : [];
  return [...new Set([...first, ...approved])].sort((a, b) => a - b);
}

const reviewOf = (approval: Approval | undefined): Review =>
  approval
    ? { status: "approved", reviewer: approval.by.name, at: approval.at.toISOString(), reference: `Revision ${approval.revision}` }
    : { status: "unverified", note: "Draft. Awaiting a Physics reviewer." };

/** Use only the signed plan. Until the first approval the model retains its code frame. */
export function withPlans(
  entry: CourseEntry,
  frames: readonly QuestionBank[],
  items: readonly ItemState[],
  body: (item: ItemState, revision: number) => Body,
) {
  const lessons = new Map(entry.associations.lessons.map((l) => [l.topicId, l]));
  const banks = new Map(frames.map((b) => [b.topicId, b]));
  for (const item of items) {
    if (item.kind !== "plan") continue;
    const { topicId } = item;
    const approval = item.approvals.at(-1);
    if (!approval && !item.hidden.length) continue;
    if (!approval || approval.revision <= hiddenUpTo(item)) {
      lessons.delete(topicId);
      banks.delete(topicId);
      continue;
    }
    const { sections, evidence, skills, misconceptions, checks, reserves, smaller } = body(item, approval.revision) as TopicPlan;
    lessons.set(topicId, { topicId, sections, evidence, review: reviewOf(approval) });
    banks.set(topicId, { course: entry.edition.key, topicId, skills, misconceptions, checks, reserves, smaller, questions: [] });
  }
  return { ...entry, associations: { ...entry.associations, lessons: [...lessons.values()] }, banks: [...banks.values()] };
}

export function buildLive(
  entry: CourseEntry,
  /** Skills, mix-ups, lesson checks and questions kept back. */
  frames: readonly QuestionBank[],
  items: readonly ItemState[],
  body: (item: ItemState, revision: number) => Body,
  { drafts }: { drafts: boolean },
): LiveCourse {
  const { key } = entry.edition;
  const approval = (item: ItemState, revision: number) => item.approvals.find((a) => a.revision === revision);

  const planned = withPlans(entry, frames, items, body);
  const banks = planned.banks.map((frame): QuestionBank => {
    const questions = items
      .filter((item) => item.kind === "question" && item.topicId === frame.topicId)
      .flatMap((item) => {
        const gone = hiddenUpTo(item);
        return servedRevisions(item, drafts).map((revision): Question => {
          const { sum: _, ...question } = body(item, revision) as QuestionBody;
          const hidden = item.hidden.findLast((h) => h.revision >= revision);
          return {
            ...question,
            id: item.ref,
            revision,
            course: key,
            topicId: item.topicId,
            review: reviewOf(approval(item, revision)),
            ...(revision <= gone && hidden && { withdrawn: { reason: hidden.reason, at: hidden.at.toISOString() } }),
          } as Question;
        });
      });
    // A smaller step has no item of its own, so its own review decides. Unapproved, it is only for the local pilot.
    const smaller = Object.fromEntries(Object.entries(frame.smaller ?? {}).filter(([, step]) => drafts || step.review.status === "approved"));
    return { ...frame, smaller, questions };
  });

  const lessons = planned.associations.lessons.flatMap((plan): LessonRevision[] => {
    let opening = "";
    const sections = plan.sections.flatMap(({ id }): LessonRevisionSection[] => {
      const item = items.find((i) => i.kind === "section" && i.topicId === plan.topicId && i.ref === id);
      const revision = item && servedRevisions(item, drafts).at(-1);
      if (!item || !revision || revision <= hiddenUpTo(item)) return [];
      const section = body(item, revision) as SectionBody;
      opening ||= section.opening ?? "";
      return [{ id, blocks: section.blocks, quick: section.quick, revision, review: reviewOf(approval(item, revision)) }];
    });
    if (!sections.length || ((!drafts || plan.review.status === "approved") && sections.length !== plan.sections.length)) return [];
    const unchecked = sections.find((s) => s.review!.status !== "approved");
    return [
      {
        course: key,
        topicId: plan.topicId,
        revision: Math.max(...sections.map((s) => s.revision!)),
        opening,
        sections,
        review: (unchecked ?? sections[0]).review!,
      },
    ];
  });
  return { ...planned, banks, lessons };
}
