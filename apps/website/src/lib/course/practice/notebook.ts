import "server-only";

// The mistake notebook: every idea a student has missed, when to check it
// again, and what they answered. Guests send their own answers and nothing is
// kept. Accounts are read from saved answers.

import connectDB from "@/lib/mongodb";
import PracticeAttempt from "@/models/practiceAttempt";
import PracticeFollowUp from "@/models/practiceFollowUp";
import mongoose from "mongoose";
import type { LiveCourse } from "../content/build";
import { explanationUrl } from "../lessons/pages";
import { allSummaries, find, isWithdrawn, skillInfo } from "./bank";
import { followUp, isEvidence } from "./follow-up";
import { grade } from "./grade";
import { toHtml } from "./html";
import type { Notebook, NotebookAnswer, NotebookItem } from "./notebook-types";
import { mark, readAttempts, seenQuestions, withKinds, type AttemptInput, type StoredAttempt } from "./record";
import type { Choice } from "../questions/types";
import { lessonUrl } from "../urls";
import { isUnitId, UNITS } from "./units";

/** Answers shown for one idea. */
const SHOWN = 10;
const ORDER = { due: 0, later: 1, gap: 2, cleared: 3 };

type Options = { today: string; detail?: boolean; explicitEdition?: boolean };

export function buildNotebook(
  entry: LiveCourse,
  attempts: readonly StoredAttempt[],
  seen: readonly string[],
  evidence: Notebook["evidence"],
  { today, detail = false, explicitEdition = false }: Options,
): Notebook {
  const pool = allSummaries(entry);
  const items = [...Map.groupBy(attempts, (a) => a.skill)].flatMap(([skill, own]): NotebookItem[] => {
    const state = followUp(own, (id, revision) => isWithdrawn(entry, id, revision));
    const info = skillInfo(entry, skill, explicitEdition);
    if (!state || !info) return [];
    const plan = entry.associations.lessons.find((l) => l.topicId === info.topicId);
    const fresh = pool.filter((q) => q.skill === skill && !seen.includes(q.id));
    const mixUp = info.mixUp(state.misconception);
    return [
      {
        skill,
        title: info.title,
        topicId: info.topicId,
        section: {
          title: plan?.sections.find((s) => s.id === info.section)?.title ?? "",
          href: lessonUrl(entry, info.topicId, { explicitEdition, section: info.section })!,
        },
        status: state.status === "cleared" ? "cleared" : !fresh.length ? "gap" : state.due <= today ? "due" : "later",
        due: state.due,
        missedOn: state.missedOn,
        ...(state.clearedOn && { clearedOn: state.clearedOn }),
        ...(mixUp && { mixUp }),
        ...(state.hinted && { hinted: true }),
        more: fresh.some((q) => !q.reserve),
        explain: info.explain,
        ...(detail && {
          answers: [...own]
            .sort((a, b) => b.at - a.at)
            .slice(0, SHOWN)
            .flatMap((a) => describe(entry, a, explicitEdition)),
        }),
      },
    ];
  });
  items.sort(
    (a, b) =>
      ORDER[a.status] - ORDER[b.status] ||
      (a.status === "cleared" ? b.clearedOn!.localeCompare(a.clearedOn!) : a.due.localeCompare(b.due)),
  );
  return { today, items, evidence };
}

const mineOf = ({ md, chart, picture }: Choice) => ({ html: toHtml(md), ...(picture && { picture }), ...(chart && { chart }) });

function describe(entry: LiveCourse, a: StoredAttempt, explicitEdition: boolean): NotebookAnswer[] {
  const found = find(entry.banks, a.question, a.revision);
  if (!found || found.withdrawn) return [];
  const { question } = found;
  const result = grade(question, a.answer);
  if (!result.valid) return [];
  const { choice, text = "", unit } = a.answer;
  const typedUnit = isUnitId(unit) ? ` ${UNITS[unit].label}` : "";
  return [
    {
      question: a.question,
      prompt: toHtml(question.prompt),
      ...(question.picture && { picture: question.picture }),
      ...(question.graph && { graph: question.graph }),
      ...(question.chart && { chart: question.chart }),
      mine:
        question.format === "choice"
          ? mineOf(question.choices.find((c) => c.id === choice)!)
          : { text: text.trim() + typedUnit },
      correct: result.correct,
      hint: a.hint,
      kind: a.kind,
      day: a.day,
      reply: toHtml(result.reply),
      explain: { title: question.explain.title, href: explanationUrl(entry, question.topicId, question.explain.block, explicitEdition) },
    },
  ];
}

const evidenceOf = (attempts: readonly StoredAttempt[]) => {
  const counted = attempts.filter((a) => isEvidence(a.kind));
  return { answered: counted.length, right: counted.filter((a) => a.correct).length };
};

/** From the answers a guest's device sent. */
export function guestNotebook(
  entry: LiveCourse,
  answers: readonly (AttemptInput & { at: number; day: string })[],
  options: Options,
): Notebook {
  const unique = [...new Map(answers.map((a) => [a.submission, a])).values()];
  const attempts = withKinds(
    entry,
    unique.flatMap((a) => {
      const row = mark(entry, a);
      return row ? [{ ...row, extra: a.extra }] : [];
    }),
  );
  return buildNotebook(entry, attempts, attempts.map((a) => a.question), evidenceOf(attempts), options);
}

/** From an account. Reads answers only for skills that were ever missed. */
export async function accountNotebook(userId: string, entry: LiveCourse, options: Options): Promise<Notebook> {
  await connectDB();
  const course = entry.edition.key;
  const rows = await PracticeFollowUp.find(
    { userId, course, ...(!options.detail && { open: true }) },
    { _id: 0, skill: 1 },
  ).lean<{ skill: string }[]>();
  const skills = rows.map((row) => row.skill);
  const [attempts, seen, evidence] = await Promise.all([
    skills.length ? readAttempts(userId, course, skills) : [],
    skills.length ? seenQuestions(userId, course) : [],
    accountEvidence(userId, entry),
  ]);
  return buildNotebook(entry, attempts, seen, evidence, options);
}

async function accountEvidence(userId: string, entry: LiveCourse): Promise<Notebook["evidence"]> {
  // Leaves out withdrawn questions, whichever way they were answered.
  const question = { $in: allSummaries(entry).map((q) => q.id) };
  const flawed = entry.banks.flatMap((bank) => bank.questions.filter((q) => q.withdrawn).map((q) => ({ question: q.id, revision: q.revision })));
  const [row] = await PracticeAttempt.aggregate<{ answered: number; right: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), course: entry.edition.key, question, kind: { $in: ["first", "delayed"] }, ...(flawed.length && { $nor: flawed }) } },
    { $group: { _id: null, answered: { $sum: 1 }, right: { $sum: { $cond: ["$correct", 1, 0] } } } },
  ]);
  return { answered: row?.answered ?? 0, right: row?.right ?? 0 };
}

/** For staff: missed ideas waiting for a question nobody has written yet. Counts only, no students. */
export async function contentGaps(entry: LiveCourse): Promise<{ topicId: string; skill: string; title: string; students: number }[]> {
  await connectDB();
  const course = entry.edition.key;
  const open = await PracticeFollowUp.find({ course, open: true }, { _id: 0, userId: 1, skill: 1 }).lean<{ userId: mongoose.Types.ObjectId; skill: string }[]>();
  const pool = allSummaries(entry);
  const bySkill = Map.groupBy(open, (row) => row.skill);
  const gaps = await Promise.all(
    [...bySkill].map(async ([skill, rows]) => {
      const ids = pool.filter((q) => q.skill === skill).map((q) => q.id);
      const done = await PracticeAttempt.aggregate<{ _id: unknown; questions: string[] }>([
        { $match: { userId: { $in: rows.map((r) => r.userId) }, course, skill, question: { $in: ids } } },
        { $group: { _id: "$userId", questions: { $addToSet: "$question" } } },
      ]);
      const info = skillInfo(entry, skill);
      return { topicId: info?.topicId ?? "", skill, title: info?.title ?? skill, students: done.filter((d) => d.questions.length >= ids.length).length };
    }),
  );
  return gaps.filter((gap) => gap.topicId && gap.students > 0).sort((a, b) => b.students - a.students);
}
