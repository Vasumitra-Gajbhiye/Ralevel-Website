import "server-only";

// What the staff pages show about items. Reads only.

import type { CourseEntry } from "../registry";
import type { QuestionBank } from "../questions/types";
import { checkRefs } from "../questions/placed";
import { itemId } from "./seeds";
import { plannedCourse } from "./store";
import { latestRevision, revisionOf, shownRevision, statusOf, type Item, type Origin, type QuestionBody, type Status } from "./types";

import { plainLine } from "./plain";

export { plainLine };

export const planSection = (entry: CourseEntry, topicId: string, id: string) =>
  entry.associations.lessons.find((l) => l.topicId === topicId)?.sections.find((s) => s.id === id);

/** What kind of change is waiting, in a few words. */
export const madeBy = (origin: Origin, by: string) => (origin === "ai" ? "AI draft" : origin === "code" ? "First draft" : `By ${by}`);

export type Row = {
  id: string;
  kind: Item["kind"];
  topicId: string;
  ref: string;
  title: string;
  /** The lesson section it belongs to. */
  section: string;
  sectionTitle: string;
  points: readonly string[];
  /** Where the question is used, when that is somewhere special. */
  use?: string;
  status: Status;
  revision: number;
  made: string;
  live: boolean;
  reports: number;
};

const sectionOf = (item: Item, body: QuestionBody | undefined, bank: QuestionBank | undefined) =>
  item.kind === "section" ? item.ref : (bank?.skills.find((s) => s.id === body?.skill)?.section ?? "");

/** Planned IDs stay fixed when a person writes a question before the agent does. */
export function unwrittenQuestions(bank: QuestionBank, existing: ReadonlySet<string>) {
  const checks = Object.entries(bank.checks).flatMap(([section, list]) =>
    list.map(({ question, title }) => ({ ref: question, section, title: `Check · ${title}`, skill: "" })));
  const reserves = bank.skills.flatMap(({ id, section, title }) =>
    bank.reserves[id] ? [{ ref: bank.reserves[id], section, title: `Reserve · ${title}`, skill: id }] : []);
  return [...checks, ...reserves].filter((slot) => !existing.has(slot.ref));
}

/** Planned sections and written items, in lesson order with each section before its questions. */
export function listRows(entry: CourseEntry, items: readonly Item[], reports: ReadonlyMap<string, number>): Row[] {
  const planned = plannedCourse(entry, items);
  const { banks } = planned;
  const rows = items
    .filter((item) => item.revisions.length || item.draft || (item.kind === "section" && planSection(planned, item.topicId, item.ref)))
    .map((item): Row => {
      const bank = banks.find((b) => b.topicId === item.topicId);
      const latest = revisionOf(item, latestRevision(item));
      const body = (item.draft?.body ?? latest?.body) as QuestionBody | undefined;
      const section = sectionOf(item, body, bank);
      const plan = planSection(planned, item.topicId, section);
      const question = item.kind === "question";
      return {
        id: item._id,
        kind: item.kind,
        topicId: item.topicId,
        ref: item.ref,
        title: item.kind === "plan" ? "Topic plan" : question ? plainLine(typeof body?.prompt === "string" ? body.prompt : "") || "New question" : (plan?.title ?? item.ref),
        section,
        sectionTitle: item.kind === "plan" ? "Plan" : plan?.title ?? "Other",
        // A draft can be half written, so nothing in it is certain.
        points: question ? (Array.isArray(body?.points) ? body.points.map(String) : []) : (plan?.points ?? []),
        ...(question && bank && checkRefs(bank).includes(item.ref) && { use: "In the lesson" }),
        ...(question && Object.values(bank?.reserves ?? {}).includes(item.ref) && { use: "Kept for a later day" }),
        status: statusOf(item),
        revision: item.draft ? latestRevision(item) + 1 : latestRevision(item),
        // Nearly everything starts as our first draft, so only a change is worth saying.
        made: item.draft ? madeBy(item.draft.origin, item.draft.by.name) : latest && latest.origin !== "code" ? madeBy(latest.origin, latest.by.name) : "",
        live: item.approvals.length > 0 && shownRevision(item) !== null,
        reports: reports.get(reportKey(item)) ?? 0,
      };
    });
  const existing = new Set(items.filter((i) => i.kind === "question").map((i) => i.ref));
  for (const bank of banks) {
    const { topicId } = bank;
    for (const { ref, title, section } of unwrittenQuestions(bank, existing)) {
      const plan = planSection(planned, topicId, section);
      rows.push({
        id: itemId(bank.course, "question", ref, topicId), kind: "question", topicId, ref, title, section,
        sectionTitle: plan?.title ?? section, points: plan?.points ?? [], status: "empty",
        revision: 0, made: "", live: false, reports: 0,
      });
    }
  }
  const order = planned.associations.lessons.flatMap((l) => l.sections.map((s) => `${l.topicId}/${s.id}`));
  const at = (row: Row) => {
    if (row.kind === "plan") return -1;
    const i = order.indexOf(`${row.topicId}/${row.section}`);
    return (i < 0 ? order.length : i) * 2 + Number(row.kind === "question");
  };
  return rows.sort((a, b) => at(a) - at(b) || a.points.join().localeCompare(b.points.join(), "en", { numeric: true }));
}

export const reportKey = ({ kind, topicId, ref }: Pick<Item, "kind" | "topicId" | "ref">) => `${kind}/${topicId}/${ref}`;
