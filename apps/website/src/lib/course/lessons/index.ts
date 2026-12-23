import "server-only";

import type { CourseKey } from "../ids";
import { EQUATIONS_OF_MOTION } from "./physics-9702-2-1";
import { EQUATIONS_OF_MOTION_2 } from "./physics-9702-2-1.r2";
import { EQUATIONS_OF_MOTION_3 } from "./physics-9702-2-1.r3";
import { EQUATIONS_OF_MOTION_4 } from "./physics-9702-2-1.r4";
import type { LessonRevision } from "./types";

/** Every revision written in code, oldest first for each topic. An old one is never edited or removed. */
const REVISIONS: readonly LessonRevision[] = [EQUATIONS_OF_MOTION, EQUATIONS_OF_MOTION_2, EQUATIONS_OF_MOTION_3, EQUATIONS_OF_MOTION_4];

/** Every revision of an edition's lessons, oldest first, so each section's history can be rebuilt. */
export const lessonHistory = (course: CourseKey) => REVISIONS.filter((lesson) => lesson.course === course);

/**
 * The newest draft of each of an edition's lessons. Pages never read these:
 * they ask `content/live`, which knows what has been approved, changed or
 * hidden since.
 */
export const lessonRevisions = (course: CourseKey) =>
  lessonHistory(course).filter((lesson, _i, all) => !all.some((other) => other.topicId === lesson.topicId && other.revision > lesson.revision));
