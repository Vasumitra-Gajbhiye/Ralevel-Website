import { randomUUID } from "node:crypto";
import { approvedPlan } from "../store";
import { ContentError } from "../errors";
import type { TopicPlan } from "../plan";
import { isHidden, liveRevision, revisionOf, statusOf, type Item, type QuestionBody } from "../types";

export const LIMITS = { topics: 2, checks: 30, tokens: 160_000, leaseMinutes: 30, checkMinutes: 45 };
export const MINIMUM = "For each point give an explanation, a quick revision point, a worked or visual example, a check after the part, two practice questions and a reserve. Illustrate spatial ideas. Give each formula its condition and explorer. Include an interactive per section where a widget fits.";

export type Slot = {
  kind: "plan" | "section" | "question";
  ref: string;
  purpose?: "check" | "practice" | "reserve";
  section?: string;
  part?: string;
  point?: string;
  skill?: string;
};
export type Task = Slot & {
  work: "write" | "check";
  topicId: string;
  version: number;
  planRevision: number;
  writer?: string;
};
export type Lease = Task & { runId: string; taskId: string; until: number };
export type Queue = { paused: boolean; topics: string[]; leases: Lease[] };
export type Usage = { topics: string[]; checks: number; tokens: number; micros: number };
export const emptyQueue = (): Queue => ({ paused: true, topics: [], leases: [] });

export function approved(item?: Item) {
  const live = item && liveRevision(item);
  if (!item || !live || isHidden(item) || item.approvals.at(-1)?.by.userId.startsWith("agent:")) return null;
  return revisionOf(item, live);
}

export const current = (item: Item) => item.review ? revisionOf(item, item.review.revision) : approved(item);
export function planFor(own: Item[]) {
  const item = own.find(i => i.kind === "plan");
  return approved(item) ? approvedPlan(item) : undefined;
}

export function questions(plan: TopicPlan, own: Item[]): Slot[] {
  const slots: Slot[] = [];
  for (const [section, checks] of Object.entries(plan.checks)) {
    for (const { question, part } of checks) slots.push({ kind: "question", purpose: "check", ref: question, section, part });
  }
  for (const [skill, ref] of Object.entries(plan.reserves)) {
    slots.push({ kind: "question", purpose: "reserve", ref, skill, section: plan.skills.find(s => s.id === skill)?.section });
  }
  // Coverage credits a question only to its first point. In particular, a
  // second point on an existing question never fills another practice slot.
  const bank = own.filter(i => i.kind === "question" && !slots.some(s => s.ref === i.ref));
  const taken = new Set([...slots, ...bank].map(i => i.ref));
  for (const { id } of plan.points) {
    const refs = bank.filter(i => (current(i)?.body as QuestionBody | undefined)?.points[0] === id)
      .slice(0, 2).map(i => i.ref);
    for (let n = 1; refs.length < 2; n++) {
      const ref = "practice-" + id.replaceAll(".", "-") + "-" + n;
      if (!taken.has(ref)) refs.push(ref);
    }
    for (const ref of refs) slots.push({ kind: "question", purpose: "practice", point: id, ref });
  }
  return slots;
}

/** Derive the queue from the actual revisions on every claim and hand-in. */
export function progress(topicId: string, items: Item[]) {
  const own = items.filter(i => i.topicId === topicId);
  const planItem = own.find(i => i.kind === "plan");
  const plan = planFor(own);
  const planRevision = approved(planItem)?.revision ?? 0;
  const tasks: Task[] = [];
  const stage = (label: string) => ({ label, tasks });
  function needs(slot: Slot) {
    const item = own.find(i => i.kind === slot.kind && i.ref === slot.ref);
    if (item?.draft) return true;
    if (item && item.review?.status !== "sent_back" && current(item)) return false;
    if (!item || !item.revisions.length || item.review?.status === "sent_back") {
      tasks.push({ ...slot, work: "write", topicId, version: item?.version ?? 0, planRevision });
    }
    return true;
  }
  if (needs({ kind: "plan", ref: topicId })) return stage(tasks.length ? "Plan needed" : "Waiting for owner");
  if (!plan || planItem?.review) return stage("Plan drafted");
  const remaining = plan.sections.filter(s => needs({ kind: "section", ref: s.id, section: s.id })).length;
  const done = plan.sections.length - remaining;
  if (remaining && !tasks.length) return stage("Waiting for owner");
  if (remaining) return stage(`Plan approved · Sections ${done} of ${plan.sections.length}`);
  const slots = questions(plan, own);
  const missing = slots.filter(needs).length;
  const count = slots.length - missing;
  if (missing && !tasks.length) return stage("Waiting for owner");
  if (missing) return stage(`Sections ${done} of ${done} · Questions ${count} of ${slots.length}`);

  let failed = false;
  for (const item of own) {
    if (item.kind === "figure" || item.draft) continue;
    const revision = current(item);
    if (revision?.origin !== "ai") continue;
    if (revision.blind) {
      failed ||= !revision.blind.agrees;
      continue;
    }
    tasks.push({ kind: item.kind, ref: item.ref, topicId, planRevision, version: item.version,
      work: "check", writer: revision.by.userId });
  }
  if (failed) return stage("Disagreement · Waiting for owner");
  return stage(tasks.length ? `Questions ${count} · ${tasks.length} blind checks left` : "Blind-checked · Waiting for owner");
}

/**
 * Live, with nothing left for a run or a person to do. `live` is whether
 * students have the lesson. A lesson that went live before plans existed keeps
 * its outline from the code, which nobody has to sign.
 */
export function finished(topicId: string, items: Item[], live: boolean) {
  if (!live) return false;
  const own = items.filter(i => i.topicId === topicId && i.kind !== "figure");
  const settled = own.every(i => {
    if (i.kind === "plan" && !i.approvals.length && !i.draft && i.review?.status === "waiting" && i.revisions.every(r => r.origin === "code")) return true;
    const status = statusOf(i);
    return status === "approved" || (i.kind !== "plan" && status === "hidden");
  });
  const { label, tasks } = progress(topicId, items);
  return settled && !tasks.length && label !== "Waiting for owner" && !label.startsWith("Disagreement");
}

export function assertRunning(queue: Queue) {
  if (queue.paused) throw new ContentError(409, "Drafting is paused. Stop here.");
}

const same = (a: Task, b: Task) => a.topicId === b.topicId && a.kind === b.kind && a.ref === b.ref &&
  a.work === b.work && a.version === b.version && a.planRevision === b.planRevision;

export function available(queue: Queue, items: Item[]) {
  return queue.topics.flatMap(id => progress(id, items).tasks);
}

export function claim(queue: Queue, tasks: Task[], runId: string, usage: Usage, now: number) {
  assertRunning(queue);
  queue.leases = queue.leases.filter(l => l.until > now && tasks.some(t => same(l, t)));
  const held = queue.leases.find(l => l.runId === runId);
  if (held) return held;
  const task = tasks.find(t =>
    (usage.topics.includes(t.topicId) || usage.topics.length < LIMITS.topics) &&
    (t.work !== "check" || (usage.checks < LIMITS.checks && t.writer !== "agent:" + runId)) &&
    !queue.leases.some(l => same(l, t)));
  if (!task) return null;
  const lease = { ...task, taskId: randomUUID(), runId, until: now + LIMITS.leaseMinutes * 60_000 };
  queue.leases.push(lease);
  return lease;
}

export function requireLease(queue: Queue, tasks: Task[], runId: string, taskId: string, now: number) {
  assertRunning(queue);
  const lease = queue.leases.find(l => l.taskId === taskId && l.runId === runId && l.until > now);
  if (!lease || !tasks.some(t => same(t, lease) && t.writer !== "agent:" + runId)) {
    throw new ContentError(409, "This task expired or changed. Call next_task.");
  }
  return lease;
}
