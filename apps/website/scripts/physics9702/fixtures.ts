// Synthetic only. These IDs and associations carry no academic approval.
const course = { board: "cambridge", level: "as-level", code: "9702" };
const topic = { ...course, chapterSlug: "kinematics", topicId: "2.1", slug: "equations-of-motion" };
const approved = {
  board: "CAIE", level: "AS", code: "9702", years: "2025-2027",
  id: "outline-a", revision: 1, reviewed: true,
  topics: [{ id: "2", points: ["direction", "drawing graphs", "signed area", "velocity",
    "gradient", "derivation", "free fall", "experiment", "projectiles"]
    .map((text, i) => ({ id: "2.1." + (i + 1), text })) }],
};
export const changed = {
  ...approved, id: "outline-b", years: "2028-2030", revision: 2,
  topics: [{ id: "2", points: approved.topics[0].points.map(p =>
    p.id === "2.1.3" ? { ...p, text: "changed requirement" } : p) }],
};
export const fixture = {
  topics: [{ ...topic, id: "lesson", detailedNotesMarkdown: "Slope", quickRevisionMarkdown: "Area" }],
  questions: [
    { ...topic, topicSlug: topic.slug, id: "mapped", stem: "Find displacement.",
      mapping: { outline: approved.id, revision: 1, years: approved.years, point: "2.1.3" } },
    { ...topic, topicSlug: topic.slug, id: "unmapped", stem: "Find acceleration." },
  ],
  outlines: [approved],
  decks: [{ slug: "motion", live: { board: "CAIE", level: "AS", topic: "2", cardCount: 1 } }],
};
export const missingDeck = { ...fixture, decks: [] };
export const guest = { saved: [], attempts: [] };
export const returning = {
  saved: [{ topic: "lesson", section: "motion-graphs" }],
  attempts: [{ question: "mapped", correct: false, at: "2026-12-20T12:00:00Z" }],
};
