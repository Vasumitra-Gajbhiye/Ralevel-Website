import type { QuestionBank } from "./types";

/** Every question placed inside a lesson. */
export const checkRefs = (bank: Pick<QuestionBank, "checks">) => Object.values(bank.checks).flatMap((list) => list.map((c) => c.question));
