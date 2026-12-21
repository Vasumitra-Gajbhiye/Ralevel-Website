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

/**
 * A short, varied set in lesson order. It takes turns between sections, then
 * between ideas, so five questions never test one thing five times. Questions
 * shown inside the lesson are used last. Returns fewer rather than repeating:
 * repeats come only when asked for, longest ago first.
 */
export function pickSet(
  pool: readonly QuestionSummary[],
  { count, seen, repeats = false }: { count: number; seen: readonly string[]; repeats?: boolean },
  random: Random,
): Picked[] {
  const fresh = pool.filter((q) => !seen.includes(q.id));
  const from = repeats && !fresh.length ? pool : fresh;
  const ordered = shuffle(from, random).sort((a, b) =>
    from === fresh ? Number(a.check) - Number(b.check) : seen.indexOf(a.id) - seen.indexOf(b.id),
  );
  // Each section's questions, with one from every idea before a second from any.
  const sections = groupBy(ordered, (q) => `${q.topicId}#${q.section}`).map((questions) => {
    const ideas = groupBy(questions, (q) => q.skill);
    const longest = Math.max(...ideas.map((idea) => idea.length));
    return Array.from({ length: longest }, (_, i) => ideas.flatMap((idea) => idea.slice(i, i + 1))).flat();
  });
  const chosen: QuestionSummary[] = [];
  for (let turn = 0; chosen.length < Math.min(count, ordered.length); turn++) {
    for (const section of shuffle(sections, random)) {
      if (section[turn] && chosen.length < count) chosen.push(section[turn]);
    }
  }
  // The pool is in lesson order.
  return pool
    .filter((q) => chosen.includes(q))
    .map((question) => ({ question, seen: from === fresh ? "new" : "repeat" }));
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

/** One question for each missed idea, new ones only. */
export function pickLike(
  pool: readonly QuestionSummary[],
  ids: readonly string[],
  { seen, count }: { seen: readonly string[]; count: number },
  random: Random,
): Picked[] {
  const skills = new Set(pool.filter((q) => ids.includes(q.id)).map((q) => q.skill));
  return pickSet(pool.filter((q) => skills.has(q.skill)), { seen: [...seen, ...ids], count }, random);
}
