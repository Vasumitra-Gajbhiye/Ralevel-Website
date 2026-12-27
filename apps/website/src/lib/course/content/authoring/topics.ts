import "server-only";
import Topic from "@/models/topic";
import { findEntry } from "../../registry";
import { courseSettings } from "../../settings";
import { routeFor } from "../../urls";
import { ContentError } from "../errors";
import type { TopicPlan } from "../plan";
import { checkContext } from "../staff";
import { statusOf, type Item, type SectionBody } from "../types";
import { approved, current, planFor } from "./queue";

// Phase 2 adapter. Plans are real course items. The edition supplies the
// independent syllabus, even when a plan hasn't been written yet.
export const course = courseSettings.key;
export const entry = findEntry(course)!;
export const topics = courseSettings.topics(entry.edition);

export function syllabus(topicId: string) {
  const topic = topics.find(t => t.id === topicId);
  if (!topic) throw new ContentError(404, "Use a topic ID from your task.");
  return topic;
}

export function context(items: Item[], topicId: string, ref: string, glossary?: readonly string[]) {
  const base = checkContext(entry, items, topicId, ref, glossary);
  const plan = planFor(items.filter(i => i.topicId === topicId));
  return plan ? { ...base, skills: plan.skills, misconceptions: plan.misconceptions, points: plan.points.map(p => p.id) } : base;
}

export function planProblems(plan: TopicPlan, topicId: string, items: Item[]) {
  const errors: string[] = [];
  const ids = syllabus(topicId).points.map(p => p.id);
  const sections = plan.sections.map(s => s.id);
  const skills = plan.skills.map(s => s.id);
  const parts = plan.sections.flatMap(s => s.parts.map(p => p.id));
  const refs = [...Object.values(plan.checks).flat().map(c => c.question), ...Object.values(plan.reserves)];
  for (const group of [sections, skills, parts, refs, plan.misconceptions.map(m => m.id)]) {
    if (new Set(group).size !== group.length) errors.push("Use distinct IDs within each list. Check " + group.join(", ") + ".");
  }
  if (plan.topicId !== topicId || plan.points.length !== ids.length || ids.some(id => !plan.points.some(p => p.id === id))) {
    errors.push("Match the topic and all its syllabus point IDs.");
  }
  for (const id of ids) {
    if (!plan.sections.some(s => s.points.includes(id))) errors.push(`Give ${id} a section.`);
  }
  for (const s of plan.sections) {
    if (s.points.some(id => !ids.includes(id))) errors.push(`Use only this topic’s points in ${s.id}.`);
    if (!plan.skills.some(skill => skill.section === s.id)) errors.push(`Give ${s.id} a skill.`);
    if (!plan.checks[s.id]?.length) errors.push(`Add a check in ${s.id}.`);
  }
  for (const [section, checks] of Object.entries(plan.checks)) {
    const s = plan.sections.find(s => s.id === section);
    if (!s) errors.push(`Remove unknown section ${section} from checks.`);
    for (const c of checks) {
      if (c.part ? !s?.parts.some(p => p.id === c.part) : !c.after) errors.push(`Place ${c.question} after a part in ${section}.`);
    }
  }
  for (const skill of plan.skills) {
    if (!sections.includes(skill.section) || !plan.reserves[skill.id]) errors.push(`Give ${skill.id} a section and reserve.`);
  }
  for (const skill of [...Object.keys(plan.reserves), ...Object.keys(plan.smaller ?? {})]) {
    if (!skills.includes(skill)) errors.push(`Use a planned skill instead of ${skill}.`);
  }
  for (const ref of refs) {
    if (ref.startsWith("practice-") || items.some(i => i.kind === "question" && i.topicId !== topicId && i.ref === ref)) errors.push(`Choose another question ID for ${ref}.`);
  }
  return errors;
}

export async function topicContext(topicId: string, items: Item[]) {
  const topic = syllabus(topicId);
  const own = items.filter(i => i.topicId === topicId);
  const { board, subject, code } = entry.edition;
  const olderNotes = await Topic.findOne({ board, subject, code, level: routeFor(entry, topicId)?.level ?? courseSettings.pilot.level,
    topicId, published: true }, { _id: 0, introMarkdown: 1, detailedNotesMarkdown: 1, quickRevisionMarkdown: 1 }).lean();
  const index = topics.indexOf(topic);
  const neighbours = [topics[index - 1]?.id, topics[index + 1]?.id];
  const tone = items.flatMap(i => {
    const rev = i.kind === "section" && neighbours.includes(i.topicId) && approved(i);
    return rev ? [{ topicId: i.topicId, section: i.ref, blocks: (rev.body as SectionBody).blocks.slice(0, 5) }] : [];
  }).slice(0, 2);
  return {
    topic, syllabusPoints: topic.points, approvedPlan: planFor(own) ?? null, olderNotes, tone,
    existing: own.map(i => ({ kind: i.kind, ref: i.ref, status: statusOf(i),
      ...(i.kind === "section" && { anchors: (current(i)?.body as SectionBody | undefined)?.blocks.flatMap(b => b.id ?? []) }) })),
    sendBack: own.flatMap(i => i.history.filter(e => e.type === "changes_requested")
      .map(({ at, reasons, note }) => ({ ref: i.ref, at, reasons, note })))
      .sort((a, b) => +b.at - +a.at).slice(0, 8),
  };
}
