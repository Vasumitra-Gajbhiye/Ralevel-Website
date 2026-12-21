import "server-only";

import type { CourseKey } from "../ids";
import { EQUATIONS_OF_MOTION } from "./physics-9702-2-1";
import type { LessonRevision } from "./types";

const REVISIONS: readonly LessonRevision[] = [EQUATIONS_OF_MOTION];

/**
 * The first drafts of an edition's lessons. Pages never read these: they ask
 * `content/live`, which knows what has been approved, changed or hidden since.
 */
export const lessonRevisions = (course: CourseKey) => REVISIONS.filter((lesson) => lesson.course === course);
