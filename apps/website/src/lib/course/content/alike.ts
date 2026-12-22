// Whether two questions look like the same question with new numbers, a new
// object or a mirrored graph. A guess from their wording and graphs: it can't
// judge Physics, so it only ever asks a reviewer to look. Pure.

import type { QuestionBody } from "./types";

/** The words of a prompt with every number, unit and name of maths taken out. */
export function promptWords(prompt: string): Set<string> {
  const plain = prompt
    .toLowerCase()
    .replace(/\\(?:text|mathrm)\{[^}]*\}/g, " ")
    .replace(/\\[a-z]+/g, " ")
    .replace(/[-+−–]?\d+(?:[.,]\d+)?/g, " ")
    .replace(/[^a-z\s]/g, " ");
  return new Set(plain.split(/\s+/).filter((w) => w.length > 1));
}

/** Shared words over all words, from 0 to 1. */
export function wordOverlap(a: string, b: string): number {
  const [x, y] = [promptWords(a), promptWords(b)];
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (x.size + y.size - shared);
}

/** One list is the other times a single number, such as −1 for a mirror image. */
function proportional(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length || !a.length) return false;
  const i = a.findIndex((v) => v !== 0);
  if (i < 0) return b.every((v) => v === 0);
  const k = b[i] / a[i];
  return k !== 0 && a.every((v, j) => Math.abs(b[j] - k * v) <= 1e-9 * Math.max(1, Math.abs(b[j])));
}

const shapeOf = (q: QuestionBody): { kind: string; values: number[] } | null => {
  if (q.graph) return { kind: "graph", values: [q.graph.start, q.graph.end] };
  // The slopes too: two curves that both start at zero are not the same curve.
  if (q.chart) return { kind: `chart:${q.chart.shows}:${q.chart.points.map((p) => (p.gradient === undefined ? "-" : "g")).join("")}`, values: q.chart.points.flatMap((p) => [p.y, ...(p.gradient === undefined ? [] : [p.gradient])]) };
  return null;
};

export const WORDS_ALONE = 0.8;
export const WORDS_WITH_GRAPH = 0.5;

/** Why two questions may be one question asked twice, or null when they look different. */
export function alike(a: QuestionBody, b: QuestionBody): string | null {
  // Choosing an answer and typing it are the same question when the rest matches.
  const overlap = wordOverlap(a.prompt, b.prompt);
  const [x, y] = [shapeOf(a), shapeOf(b)];
  if (x && y) {
    if (x.kind === y.kind && proportional(x.values, y.values) && overlap >= WORDS_WITH_GRAPH) {
      return "Its graph is the same shape, mirrored or rescaled, and it asks the same thing.";
    }
    return null;
  }
  if (x || y) return null;
  return overlap >= WORDS_ALONE ? "It has the same wording with different numbers or a different object." : null;
}
