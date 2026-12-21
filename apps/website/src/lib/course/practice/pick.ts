// Chooses questions for a set. Pure: the caller supplies the randomness.

import type { QuestionSummary, Seen } from "./types";

export type Picked = { question: QuestionSummary; seen: Seen };
type Random = () => number;

export const SET_SIZES = [3, 5, 10] as const;
export const DEFAULT_SIZE = 5;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const groupBy = <T>(items: readonly T[], key: (item: T) => string) => [...Map.groupBy(items, key).values()];

/** Takes turns between sections, then between ideas, so no one thing is tested over and over. */
function spread(questions: readonly QuestionSummary[], random: Random): QuestionSummary[] {
  const turns = <T>(groups: T[][]) =>
    Array.from({ length: Math.max(0, ...groups.map((g) => g.length)) }, (_, i) => groups.flatMap((g) => g.slice(i, i + 1)));
  const sections = groupBy(shuffle(questions, random), (q) => `${q.topicId}#${q.section}`).map((section) =>
    turns(groupBy(section, (q) => q.skill)).flat(),
  );
  return turns(sections).flatMap((turn) => shuffle(turn, random));
}

/**
 * A short, varied set in lesson order. Questions shown inside the lesson are
 * used last. Returns fewer rather than repeating: repeats come only when asked
 * for, longest ago first.
 */
export function pickSet(
  pool: readonly QuestionSummary[],
  { count, seen, repeats = false }: { count: number; seen: readonly string[]; repeats?: boolean },
  random: Random,
): Picked[] {
  const fresh = pool.filter((q) => !seen.includes(q.id));
  const again = repeats && !fresh.length;
  const ordered = again
    ? [...pool].sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id))
    : [false, true].flatMap((check) => spread(fresh.filter((q) => q.check === check), random));
  const chosen = ordered.slice(0, count);
  // The pool is in lesson order.
  return pool.filter((q) => chosen.includes(q)).map((question) => ({ question, seen: again ? "repeat" : "new" }));
}

/**
 * Another question on the same idea. `seen` was answered before today's set
 * and `current` is already in it. A question from an earlier set is offered
 * only when nothing new is left, and marked so the page can say so.
 */
export function pickSimilar(
  pool: readonly QuestionSummary[],
  id: string,
  { seen, current }: { seen: readonly string[]; current: readonly string[] },
  random: Random,
): Picked | null {
  const skill = pool.find((q) => q.id === id)?.skill;
  const same = pool.filter((q) => q.skill === skill && q.id !== id && !current.includes(q.id));
  const [fresh] = shuffle(same.filter((q) => !seen.includes(q.id)), random).sort((a, b) => Number(a.check) - Number(b.check));
  if (fresh) return { question: fresh, seen: "new" };
  const [oldest] = same.sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id));
  return oldest ? { question: oldest, seen: "repeat" } : null;
}

/** New questions on the ideas behind these ones, taking turns between ideas. */
export function pickLike(
  pool: readonly QuestionSummary[],
  ids: readonly string[],
  { seen, count }: { seen: readonly string[]; count: number },
  random: Random,
): Picked[] {
  const skills = new Set(pool.filter((q) => ids.includes(q.id)).map((q) => q.skill));
  return pickSet(pool.filter((q) => skills.has(q.skill)), { seen: [...seen, ...ids], count }, random);
}
