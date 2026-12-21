import "server-only";

// Saves marked answers to a student's account and reads back what follows from
// them. `userId` is always the UserData ID from the server session. An answer
// is marked here again, never taken from the browser, and saved once however
// often it arrives. Everything else is worked out from the saved answers, so a
// save that stopped half way is put right by the next one.

import connectDB from "@/lib/mongodb";
import { setActivity } from "@/lib/study/activity";
import { localDay } from "@/lib/study/days";
import PracticeAttempt from "@/models/practiceAttempt";
import PracticeFollowUp from "@/models/practiceFollowUp";
import mongoose from "mongoose";
import type { CourseEntry } from "../registry";
import { find, isWithdrawn } from "./bank";
import { followUp, kindOf, type AttemptKind } from "./follow-up";
import { grade } from "./grade";
import { questionBanks } from "../questions";
import type { AnswerInput } from "./types";

/** One answer as the browser describes it. Says nothing about whether it is right. */
export type AttemptInput = {
  submission: string;
  set: string;
  id: string;
  revision: number;
  order?: string[];
  answer: AnswerInput;
  hint: boolean;
  /** An extra question straight after a miss. */
  extra?: boolean;
};

export type StoredAttempt = {
  submission: string;
  set: string;
  topicId: string;
  section: string;
  skill: string;
  question: string;
  revision: number;
  order?: string[];
  answer: AnswerInput;
  hint: boolean;
  correct: boolean;
  misconception?: string;
  kind: AttemptKind;
  at: number;
  day: string;
};

type Marked = Omit<StoredAttempt, "kind"> & { point: string; marks: number };

/** Marks one answer against its exact revision. Null when it can't count. */
export function mark(entry: CourseEntry, input: AttemptInput & { at: number; day: string }): Marked | null {
  const found = find(questionBanks(entry.edition.key), input.id, input.revision);
  if (!found || found.withdrawn) return null;
  const { bank, question } = found;
  const result = grade(question, input.answer);
  if (!result.valid) return null;
  const { choice, text, unit } = input.answer;
  return {
    submission: input.submission,
    set: input.set,
    topicId: question.topicId,
    section: bank.skills.find((s) => s.id === question.skill)!.section,
    skill: question.skill,
    point: question.points[0],
    question: question.id,
    revision: question.revision,
    ...(input.order && { order: input.order }),
    answer: { ...(choice && { choice }), ...(text && { text }), ...(unit && { unit }) },
    hint: input.hint,
    correct: result.correct,
    marks: result.correct ? question.marks : 0,
    ...(result.misconception && { misconception: result.misconception }),
    at: input.at,
    day: input.day,
  };
}

/** Marked answers with their kinds, oldest first. The same rules for guests and accounts. */
export function withKinds(
  entry: CourseEntry,
  marked: readonly (Marked & { extra?: boolean })[],
  before: readonly StoredAttempt[] = [],
): (Marked & { kind: AttemptKind })[] {
  const gone = (id: string) => isWithdrawn(entry, id);
  const history = new Map<string, StoredAttempt[]>();
  for (const a of before) history.set(a.skill, [...(history.get(a.skill) ?? []), a]);
  return [...marked]
    .sort((a, b) => a.at - b.at)
    .map(({ extra, ...a }) => {
      const same = history.get(a.skill) ?? [];
      const row = { ...a, kind: kindOf(same, { question: a.question, day: a.day, extra }, gone) };
      history.set(a.skill, [...same, row]);
      return row;
    });
}

type Row = Omit<StoredAttempt, "at"> & { at: Date };
const fromRow = ({ at, ...row }: Row): StoredAttempt => ({ ...row, at: at.getTime() });
const FIELDS = { _id: 0, userId: 0, course: 0, point: 0, marks: 0 };

/** A student's answers in a course, oldest first. */
export async function readAttempts(userId: string, course: string, skills?: readonly string[]): Promise<StoredAttempt[]> {
  await connectDB();
  const rows = await PracticeAttempt.find({ userId, course, ...(skills && { skill: { $in: skills } }) }, FIELDS)
    .sort({ at: 1 })
    .lean<Row[]>();
  return rows.map(fromRow);
}

/** Every question a student has answered in a course, oldest answer first. */
export async function seenQuestions(userId: string, course: string): Promise<string[]> {
  await connectDB();
  const rows = await PracticeAttempt.aggregate<{ _id: string }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), course } },
    { $group: { _id: "$question", at: { $max: "$at" } } },
    { $sort: { at: 1 } },
  ]);
  return rows.map((row) => row._id);
}

/**
 * What the device has seen with what the account has, oldest first. Practice
 * still works from the device's list when the account can't be read.
 */
export async function withAccount(userId: string | null, entry: CourseEntry, seen: string[]): Promise<string[]> {
  if (!userId) return seen;
  try {
    return [...new Set([...(await seenQuestions(userId, entry.edition.key)), ...seen])];
  } catch (error) {
    console.error("Reading an account's questions failed:", error);
    return seen;
  }
}

const isDuplicate = (error: unknown) => (error as { code?: number } | null)?.code === 11000;

/**
 * Saves answers and returns what the account now holds for each, by
 * submission. An answer sent before, or a question already answered in the same
 * set, returns the one saved first. One that can't be marked is left out.
 */
export async function recordAttempts(
  userId: string,
  entry: CourseEntry,
  inputs: readonly (AttemptInput & { at: number })[],
  timeZone: string,
): Promise<Map<string, StoredAttempt>> {
  const course = entry.edition.key;
  const marked = inputs.flatMap((input) => {
    const row = mark(entry, { ...input, day: localDay(new Date(input.at), timeZone) });
    return row ? [{ ...row, extra: input.extra }] : [];
  });
  const saved = new Map<string, StoredAttempt>();
  if (!marked.length) return saved;

  const skills = [...new Set(marked.map((a) => a.skill))];
  const before = await readAttempts(userId, course, skills);
  const known = (a: Pick<Marked, "submission" | "set" | "question" | "revision">, rows: readonly StoredAttempt[]) =>
    rows.find((b) => b.submission === a.submission) ??
    rows.find((b) => b.set === a.set && b.question === a.question && b.revision === a.revision);
  const fresh = marked.filter((a) => !known(a, before));
  for (const row of withKinds(entry, fresh, before)) {
    try {
      await PracticeAttempt.create({ ...row, userId, course, at: new Date(row.at) });
    } catch (error) {
      // Another tab or an earlier try got there first, and that one stands.
      if (!isDuplicate(error)) throw error;
    }
  }

  const after = await settle(userId, entry, skills);
  for (const a of marked) {
    const stored = known(a, after);
    if (stored) saved.set(a.submission, stored);
  }
  await countActivity(userId, new Set([...saved.values()].map((a) => a.day)));
  return saved;
}

/** Works out the follow-up for these skills from every answer saved so far. */
async function settle(userId: string, entry: CourseEntry, skills: readonly string[]): Promise<StoredAttempt[]> {
  const course = entry.edition.key;
  const all = await readAttempts(userId, course, skills);
  for (const skill of skills) {
    const own = all.filter((a) => a.skill === skill);
    const state = followUp(own, (id) => isWithdrawn(entry, id));
    if (!state) {
      // The only miss was on a question since withdrawn, so nothing is waiting.
      await PracticeFollowUp.updateOne({ userId, course, skill }, { $set: { open: false } });
      continue;
    }
    try {
      await PracticeFollowUp.updateOne(
        { userId, course, skill, answers: { $lte: own.length } },
        { $set: { open: state.status === "open", due: state.due, answers: own.length } },
        { upsert: true },
      );
    } catch (error) {
      // A result from more answers is already there.
      if (!isDuplicate(error)) throw error;
    }
  }
  return all;
}

/** Counts new questions answered on these days. Going over old ones again isn't counted. */
async function countActivity(userId: string, days: Iterable<string>) {
  for (const day of days) {
    const count = await PracticeAttempt.countDocuments({ userId, day, kind: { $ne: "repeat" } });
    await setActivity(userId, "questions", day, count);
  }
}
