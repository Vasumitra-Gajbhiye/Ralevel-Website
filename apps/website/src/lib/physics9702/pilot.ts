import { courseSettings } from "@/lib/course/settings";
// Server-only switch for the Physics 9702 course.
//
// Live on ralevel.com, where students get only what a reviewer has approved.
// PHYSICS_9702_PILOT=off, then a restart, takes the whole course back to the
// older notes. On a development copy it is the other way round: off until
// PHYSICS_9702_PILOT=local asks for it, and our drafts show too.
export function physicsPilotEnabled(course: {
  board: string;
  level: string;
  subject: string;
  code: string;
  examYear: number;
}) {
  const { board, level, subject, code, examYear } = courseSettings.pilot;
  return switchedOn() &&
    course.board === board && course.level === level &&
    course.subject === subject && course.code === code &&
    course.examYear === examYear;
}

/**
 * Whether the live site has been told to take the course down. Read by the proxy
 * on every request, so pages remembered while it was on are never shown again.
 * A development copy remembers no pages and reads the switch as it builds each one.
 */
export const courseTakenDown = () => process.env.NODE_ENV === "production" && !switchedOn();

function switchedOn() {
  const choice = process.env[courseSettings.pilotSwitch]?.trim();
  if (process.env.NODE_ENV === "production") return choice !== "off";
  return process.env.NODE_ENV === "development" && !process.env.VERCEL && choice === "local";
}

/**
 * The tools for running a rehearsal: the test clock and the rehearsal check. Never on the live site, whether or not the course is.
 */
export const localPilotTools = () => process.env.NODE_ENV === "development" && switchedOn();
