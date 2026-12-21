import "server-only";

import type { CourseKey } from "../ids";
import { EQUATIONS_OF_MOTION } from "./physics-9702-2-1";
import type { LessonRevision } from "./types";

const REVISIONS: readonly LessonRevision[] = [EQUATIONS_OF_MOTION];

/**
 * The structured lesson for a topic, or null while only the older notes
 * exist. Callers show it only for a course whose pilot is on.
 */
export const lessonRevision = (course: CourseKey, topicId: string) =>
  REVISIONS.find((lesson) => lesson.course === course && lesson.topicId === topicId) ?? null;
