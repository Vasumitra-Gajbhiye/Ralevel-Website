import "server-only";
import Topic from "@/models/Topic";
import { findEntry } from "../../registry";
import { courseSettings } from "../../settings";
import { routeFor } from "../../urls";
import { ContentError } from "../errors";
import type { TopicPlan } from "../plan";
import { checkContext } from "../staff";
import { statusOf, type Item, type QuestionBody, type SectionBody } from "../types";
import { approved, current, planFor } from "./queue";

// Plans are real course items. The edition supplies the independent syllabus,
// even when a plan hasn't been written yet.
export const course = courseSettings.key;
export const entry = findEntry(course)!;
export const topics = courseSettings.asTopics(entry.edition);

export function syllabus(topicId: string) {
  const topic = topics.find(t => t.id === topicId);
  if (!topic) throw new ContentError(404, "Use a topic ID from your task.");
  return topic;
}

export function context(items: Item[], topicId: string, ref: string, glossary?: readonly string[]) {
  return checkContext(entry, items, topicId, ref, glossary);
}

export function planProblems(plan: TopicPlan, topicId: string, items: Item[]) {
  const errors: string[] = [];
  const refs = [...Object.values(plan.checks).flat().map(c => c.question), ...Object.values(plan.reserves)];
  for (const s of plan.sections) {
    if (!plan.skills.some(skill => skill.section === s.id)) errors.push(`Give ${s.id} a skill.`);
    if (!plan.checks[s.id]?.length) errors.push(`Add a check in ${s.id}.`);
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
    // Blank sections the plan names aren't work anyone has done.
    existing: own.filter(i => i.revisions.length || i.draft).map(i => ({ kind: i.kind, ref: i.ref, status: statusOf(i),
      ...(i.kind === "question" && { primaryPoint: (current(i)?.body as QuestionBody | undefined)?.points[0] }),
      ...(i.kind === "section" && { anchors: (current(i)?.body as SectionBody | undefined)?.blocks.flatMap(b => b.id ?? []) }) })),
    sendBack: own.flatMap(i => i.history.filter(e => e.type === "changes_requested")
      .map(({ at, reasons, note }) => ({ ref: i.ref, at, reasons, note })))
      .sort((a, b) => +b.at - +a.at).slice(0, 8),
  };
}
