// Server-only opt-in. No public route consumes this switch in Phase 0.
export function physicsPilotEnabled(course: {
  board: string;
  level: string;
  subject: string;
  code: string;
  examYear: number;
}) {
  return process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    process.env.PHYSICS_9702_PILOT === "local" &&
    course.board === "cambridge" && course.level === "as-level" &&
    course.subject === "physics" && course.code === "9702" &&
    course.examYear === 2027;
}
