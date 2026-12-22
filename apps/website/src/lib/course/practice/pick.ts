// Chooses questions for a set. Pure: the caller supplies the randomness.

import type { QuestionSummary, Seen } from "./types";

export type Picked = { question: QuestionSummary; seen: Seen };
type Random = () => number;

export const SET_SIZES = [3, 5, 10] as const;
export const DEFAULT_SIZE = 5;
/** Missed ideas checked in one sitting. Any others wait for the next. */
export const MAX_REVIEW = 5;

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
  pool = pool.filter((q) => !q.reserve);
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
  const same = pool.filter((q) => q.skill === skill && !q.reserve && q.id !== id && !current.includes(q.id));
  const [fresh] = shuffle(same.filter((q) => !seen.includes(q.id)), random).sort((a, b) => Number(a.check) - Number(b.check));
  if (fresh) return { question: fresh, seen: "new" };
  const [oldest] = same.sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id));
  return oldest ? { question: oldest, seen: "repeat" } : null;
}

/**
 * New questions on the ideas behind these ones, taking turns between ideas.
 * When every one has been answered, the ones answered longest ago come back,
 * marked as repeats. The questions just missed are used only if nothing else is left.
 */
export function pickLike(
  pool: readonly QuestionSummary[],
  ids: readonly string[],
  { seen, count }: { seen: readonly string[]; count: number },
  random: Random,
): Picked[] {
  const skills = new Set(pool.filter((q) => ids.includes(q.id)).map((q) => q.skill));
  const same = pool.filter((q) => skills.has(q.skill));
  const picked = pickSet(same, { seen: [...seen, ...ids], count }, random);
  if (picked.length) return picked;
  const others = same.filter((q) => !ids.includes(q.id));
  return pickSet(others.some((q) => !q.reserve) ? others : same, { seen, count, repeats: true }, random).map((p) => ({ ...p, seen: "repeat" }));
}

/**
 * One new question for each missed idea, to check it on a later day. The one
 * kept back for this comes first. `early` is for practising before the check
 * is due, and leaves that one alone. An idea with nothing new left is skipped,
 * unless the student asked for `repeats`: then it gets the question answered
 * longest ago, marked as a repeat. A repeat is never offered while something
 * new is left, and it can't clear the idea.
 */
export function pickReview(
  pool: readonly QuestionSummary[],
  skills: readonly string[],
  { seen, count, early = false, repeats = false }: { seen: readonly string[]; count: number; early?: boolean; repeats?: boolean },
  random: Random,
): Picked[] {
  return skills
    .flatMap((skill): Picked[] => {
      const same = pool.filter((q) => q.skill === skill);
      const fresh = same.filter((q) => !seen.includes(q.id) && !(early && q.reserve));
      const [best] = shuffle(fresh, random).sort(
        (a, b) => Number(b.reserve) - Number(a.reserve) || Number(a.check) - Number(b.check),
      );
      if (best) return [{ question: best, seen: "new" }];
      // Only once every question on the idea has been answered, the one kept back included.
      if (!repeats || same.some((q) => !seen.includes(q.id))) return [];
      const [oldest] = [...same].sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id));
      return oldest ? [{ question: oldest, seen: "repeat" }] : [];
    })
    .slice(0, count);
}
