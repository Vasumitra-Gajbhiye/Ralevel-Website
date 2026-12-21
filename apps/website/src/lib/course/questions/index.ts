import "server-only";

import type { CourseKey } from "../ids";
import { EQUATIONS_OF_MOTION_QUESTIONS } from "./physics-9702-2-1";
import type { QuestionBank } from "./types";

const BANKS: readonly QuestionBank[] = [EQUATIONS_OF_MOTION_QUESTIONS];

/**
 * The first drafts of an edition's questions, with its skills and mix-ups.
 * Student pages and marking use `content/live` instead, which knows what has
 * been approved, changed or hidden since.
 */
export const questionBanks = (course: CourseKey) => BANKS.filter((bank) => bank.course === course);
