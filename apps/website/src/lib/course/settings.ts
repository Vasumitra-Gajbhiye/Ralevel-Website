import { courseKey } from "./ids";
import type { Edition } from "./types";

// Client-safe. The caller supplies the edition so links and forms never import
// the registry, lesson drafts or question banks.
const years = "2025-2027";
const pilot = { board: "cambridge", subject: "physics", code: "9702", level: "as-level", examYear: 2027 } as const;

export const courseSettings = {
  key: courseKey({ ...pilot, years }),
  years,
  name: "Physics 9702",
  subjectName: "Physics",
  examBoard: "Cambridge",
  examWording: "SI units and signs, 9702 wording, UK English",
  pilot,
  pilotSwitch: "PHYSICS_9702_PILOT",
  staffSlug: `${pilot.subject}-${pilot.code}`,
  asTopics: (edition: Edition) => edition.chapters.filter((c) => c.stage === "as").flatMap((c) => c.topics),
  topics: (edition: Edition) => edition.chapters.flatMap((chapter) => chapter.topics),
  model: { topicId: "2.1", section: "motion-graphs" },
} as const;
