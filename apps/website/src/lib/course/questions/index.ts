import "server-only";

import type { CourseKey } from "../ids";
import { EQUATIONS_OF_MOTION_QUESTIONS } from "./physics-9702-2-1";
import type { QuestionBank } from "./types";

const BANKS: readonly QuestionBank[] = [EQUATIONS_OF_MOTION_QUESTIONS];

/** Question banks for an edition. Callers show them only while its pilot is on. */
export const questionBanks = (course: CourseKey) => BANKS.filter((bank) => bank.course === course);
