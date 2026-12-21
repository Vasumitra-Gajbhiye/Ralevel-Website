import "server-only";

// What the staff pages show about items. Reads only.

import type { CourseEntry } from "../registry";
import type { QuestionBank } from "../questions/types";
import { checkRefs } from "../questions/placed";
import { questionBanks } from "../questions";
import { latestRevision, revisionOf, shownRevision, statusOf, type Item, type Origin, type QuestionBody, type Status } from "./types";

const PLAIN: [RegExp, string][] = [
  [/\$\$?([^$]+)\$\$?/g, "$1"],
  [/\\[td]?frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2 "],
  [/\^\{?\\circ\}?/g, "°"],
  [/\\(?:text|mathrm)\{([^}]*)\}/g, "$1"],
  [/\^\{?-1\}?/g, "⁻¹"],
  [/\^\{?-2\}?/g, "⁻²"],
  [/\^\{?2\}?/g, "²"],
  [/\\times/g, "×"],
  [/\\[ ,;]/g, " "],
  [/\\[a-zA-Z]+/g, " "],
  [/\[([^\]]+)\]\([^)]+\)/g, "$1"],
  [/[*_{}|\\]/g, ""],
  [/\s+/g, " "],
];
/** Markdown as one plain line, for lists and page titles. */
export function plainLine(md: string, max = 170) {
  const line = PLAIN.reduce((text, [from, to]) => text.replace(from, to), md).trim();
  return line.length > max ? `${line.slice(0, max).replace(/\s+\S*$/, "").replace(/[.,;:?]$/, "")}…` : line;
}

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

/** Everything someone has written, in lesson order with each section before its questions. */
export function listRows(entry: CourseEntry, items: readonly Item[], reports: ReadonlyMap<string, number>): Row[] {
  const banks = questionBanks(entry.edition.key);
  const rows = items
    .filter((item) => item.revisions.length || item.draft)
    .map((item): Row => {
      const bank = banks.find((b) => b.topicId === item.topicId);
      const latest = revisionOf(item, latestRevision(item));
      const body = (item.draft?.body ?? latest?.body) as QuestionBody | undefined;
      const section = sectionOf(item, body, bank);
      const plan = planSection(entry, item.topicId, section);
      const question = item.kind === "question";
      return {
        id: item._id,
        kind: item.kind,
        topicId: item.topicId,
        ref: item.ref,
        title: question ? plainLine(typeof body?.prompt === "string" ? body.prompt : "") || "New question" : (plan?.title ?? item.ref),
        section,
        sectionTitle: plan?.title ?? "Other",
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
  const order = entry.associations.lessons.flatMap((l) => l.sections.map((s) => `${l.topicId}/${s.id}`));
  const at = (row: Row) => {
    const i = order.indexOf(`${row.topicId}/${row.section}`);
    return (i < 0 ? order.length : i) * 2 + Number(row.kind === "question");
  };
  return rows.sort((a, b) => at(a) - at(b) || a.points.join().localeCompare(b.points.join(), "en", { numeric: true }));
}

export const reportKey = ({ kind, topicId, ref }: Pick<Item, "kind" | "topicId" | "ref">) => `${kind}/${topicId}/${ref}`;
