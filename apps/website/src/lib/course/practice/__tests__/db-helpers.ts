// Shared by the database tests for practice and sync. Not a test file.
//
// Each suite mocks "server-only", the rate limit, getAuthSession and
// next/headers itself, because vi.mock only applies to the file that calls it.
import mongoose from "mongoose";
import { questionBanks } from "../../questions";
import type { AnswerInput } from "../types";

export const TEST_DB = "mongodb://127.0.0.1:27028/ralevel_test";
export const COURSE = "cambridge/physics/9702/2025-2027";
export const HOST = "localhost:3000";

/** Refuses to run against anything but the disposable test database. */
export function assertTestDatabase() {
  const uri = process.env.MONGODB_URI ?? "";
  if (uri !== TEST_DB) throw new Error(`These tests only run against ${TEST_DB}, not ${uri || "an unset MONGODB_URI"}.`);
}

export const uuid = () => crypto.randomUUID();
export const newStudent = () => new mongoose.Types.ObjectId().toString();

export function post(url: string, body: unknown, { origin = `http://${HOST}`, raw }: { origin?: string | null; raw?: string } = {}) {
  return new Request(`http://${HOST}${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", host: HOST, ...(origin ? { origin } : {}) },
    body: raw ?? JSON.stringify(body),
  });
}

export async function read(res: Response) {
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

const [bank] = questionBanks(COURSE);
export const questionOf = (id: string) => bank.questions.find((q) => q.id === id)!;

/** An answer that is right, however the question is asked. */
export function rightAnswer(id: string): AnswerInput {
  const q = questionOf(id);
  return q.format === "choice" ? { choice: q.answer } : { text: String(q.answer.value), unit: q.answer.unit };
}

/** An answer that is marked, and wrong. `slip` picks the nth listed mix-up of a number question, or the nth wrong choice. */
export function wrongAnswer(id: string, slip = 0): AnswerInput {
  const q = questionOf(id);
  if (q.format === "choice") return { choice: q.choices.filter((c) => c.id !== q.answer)[slip].id };
  return { text: String(q.slips[slip].value), unit: q.answer.unit };
}

/** The mix-up a wrong answer shows, when it shows one. */
export function slipOf(id: string, slip = 0): string | undefined {
  const q = questionOf(id);
  return q.format === "choice" ? q.choices.filter((c) => c.id !== q.answer)[slip].misconception : q.slips[slip].misconception;
}
