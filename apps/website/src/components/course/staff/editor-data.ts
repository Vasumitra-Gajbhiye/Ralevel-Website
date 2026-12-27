import { courseSettings } from "@/lib/course/settings";
import "server-only";

// What the editor pages hand to the editor: the topic's syllabus points,
// skills, mix-ups and the sections a question can link to. Plain data only.

import { unwrittenQuestions } from "@/lib/course/content/views";
import { checkContext } from "@/lib/course/content/staff";
import { listItems, plannedCourse } from "@/lib/course/content/store";
import { latestRevision, revisionOf, shownRevision, type Item, type SectionBody } from "@/lib/course/content/types";
import type { CourseKey } from "@/lib/course/ids";
import type { CourseEntry } from "@/lib/course/registry";
import { blockName, blockTitle } from "./editor-model";

export const COURSE_KEY: CourseKey = courseSettings.key;

const bodyOf = (item: Item) => revisionOf(item, shownRevision(item) ?? latestRevision(item))?.body;

/** Plain copies, so nothing from the database reaches the browser by accident. */
export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export async function editorContext(entry: CourseEntry, topicId: string, ref: string) {
  const course = entry.edition.key;
  const topic = courseSettings.topics(entry.edition).find((t) => t.id === topicId);
  if (!topic) return null;

  const items = await listItems(course);
  const planned = plannedCourse(entry, items);
  const bank = planned.banks.find((b) => b.topicId === topicId);
  const plan = planned.associations.lessons.find((l) => l.topicId === topicId);

  const sections = (plan?.sections ?? []).map((s) => {
    const item = items.find((i) => i.kind === "section" && i.topicId === topicId && i.ref === s.id);
    const body = item && (bodyOf(item) as SectionBody | undefined);
    const blocks = (body?.blocks ?? []).flatMap((b) => {
      const title = blockTitle(b);
      return b.id ? [{ id: b.id, label: `${blockName(b.kind)}${title ? `: ${title}` : ""}` }] : [];
    });
    return { id: s.id, title: s.title, blocks };
  });

  const linked: Record<string, string[]> = {};
  const context = checkContext(entry, items, topicId, ref);
  for (const link of context.linked) {
    if (link.section === ref) (linked[link.block] ??= []).push(link.question);
  }

  const outline = context.plan;
  const parts = outline?.sections.find((section) => section.id === ref)?.parts ?? [];
  const anchors = [
    ...Object.values(outline?.evidence ?? {}).filter((e) => e.section === ref).flatMap((e) => [e.explain, e.example, e.write]),
    ...(outline?.checks[ref] ?? []).flatMap((c) => [c.after, c.from?.after]),
  ];

  return {
    parts,
    anchors: [...new Set(anchors.filter((id): id is string => !!id))],
    topic: { id: topic.id, title: topic.title },
    plan: plan ? [...plan.sections] : [],
    points: topic.points.map((p) => ({ id: p.id, summary: p.summary })),
    skills: (bank?.skills ?? []).map((s) => ({ id: s.id, section: s.section, title: s.title })),
    misconceptions: (bank?.misconceptions ?? []).map((m) => ({ id: m.id, label: m.label })),
    sections,
    linked,
    syllabusUrl: entry.edition.source.syllabusUrl,
    canAddQuestions: !!bank,
    slots: bank ? unwrittenQuestions(bank, new Set(items.filter((i) => i.kind === "question").map((i) => i.ref))) : [],
  };
}
