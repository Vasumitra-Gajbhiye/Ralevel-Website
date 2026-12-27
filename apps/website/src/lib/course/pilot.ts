import { courseSettings } from "@/lib/course/settings";
import "server-only";

// Which verified editions the public pages may use. Off means every page
// falls back to the published Topic records, exactly as for other subjects.

import { physicsPilotEnabled } from "@/lib/physics9702/pilot";
import { normalizeBoard } from "./ids";
import { defaultEntry, type CourseEntry } from "./registry";

/** The course's default edition, or null while its pilot is switched off. */
export function pilotEntry(course: { board: string; subject: string; code: string }): CourseEntry | null {
  const board = normalizeBoard(course.board);
  if (!board || !physicsPilotEnabled({ ...course, level: courseSettings.pilot.level, examYear: courseSettings.pilot.examYear })) return null;
  return defaultEntry({ board, subject: course.subject, code: course.code });
}
